# ArgueWell — Argument Strength Scorer Training Script
# RoBERTa + Regression Head → ONNX
# Run on Google Colab with T4 GPU

# ─────────────────────────────────────────────────────────────────────────────
# Cell 1: Install
# ─────────────────────────────────────────────────────────────────────────────

# !pip install -q transformers datasets torch accelerate onnx onnxruntime scipy

# ─────────────────────────────────────────────────────────────────────────────
# Cell 2: Configuration
# ─────────────────────────────────────────────────────────────────────────────

import os
import math
import random
import numpy as np
import torch
import torch.nn as nn
from pathlib import Path

MODEL_NAME = "roberta-base"
OUTPUT_DIR = "/content/scorer_model"
ONNX_OUTPUT = "/content/scorer_onnx"
MAX_LEN = 256
BATCH_SIZE = 16
NUM_EPOCHS = 5
LR = 2e-5
WARMUP_RATIO = 0.1
FP16 = True

print(f"Device: {'cuda' if torch.cuda.is_available() else 'cpu'}")

# ─────────────────────────────────────────────────────────────────────────────
# Cell 3: Custom RoBERTa Regression Model
# ─────────────────────────────────────────────────────────────────────────────

from transformers import AutoModel, AutoConfig, AutoTokenizer, PreTrainedModel


class RobertaForStrengthRegression(PreTrainedModel):
    """
    RoBERTa with a single regression head.
    Output: sigmoid(linear(CLS)) * 10.0  → range [0, 10]
    Loss: MSE
    """
    config_class = AutoConfig

    def __init__(self, config):
        super().__init__(config)
        self.roberta = AutoModel.from_config(config)
        self.dropout = nn.Dropout(config.hidden_dropout_prob if hasattr(config, 'hidden_dropout_prob') else 0.1)
        self.regressor = nn.Linear(config.hidden_size, 1)
        self.post_init()

    def forward(self, input_ids, attention_mask, labels=None):
        outputs = self.roberta(input_ids=input_ids, attention_mask=attention_mask)
        pooled = outputs.last_hidden_state[:, 0, :]  # CLS token
        pooled = self.dropout(pooled)
        logits = self.regressor(pooled)  # (batch, 1)
        score = torch.sigmoid(logits) * 10.0  # (batch, 1)

        loss = None
        if labels is not None:
            loss = nn.MSELoss()(score.squeeze(-1), labels.float())
        return (loss, score) if loss is not None else score


# ─────────────────────────────────────────────────────────────────────────────
# Cell 4: Synthetic Strength-Rated Dataset
# ─────────────────────────────────────────────────────────────────────────────

from datasets import Dataset, DatasetDict

STRONG_ARGUMENTS = [
    # (text, strength 0-10)
    ("Multiple peer-reviewed studies with large sample sizes consistently demonstrate that the carbon tax implemented in British Columbia reduced fuel use by 15% without hampering economic growth.", 9.2),
    ("The IPCC Sixth Assessment Report, representing the consensus of thousands of climate scientists, concludes with 95% confidence that human activities are the primary driver of warming since 1950.", 9.5),
    ("Randomized controlled trials across 15 countries show that cash transfer programs consistently improve children's school attendance by 20–40% and reduce malnutrition rates.", 8.8),
    ("Meta-analysis of 200 studies on minimum wage increases finds no significant negative impact on employment in most labor markets, contrary to classical economic predictions.", 8.5),
]

MODERATE_ARGUMENTS = [
    ("Most economists agree that free trade generally benefits participating countries, though some sectors may be disadvantaged.", 6.3),
    ("Evidence suggests that meditation can reduce stress symptoms, though individual results may vary considerably.", 5.8),
    ("Historical data indicates that gun control measures tend to correlate with lower gun homicide rates, though causation is complex.", 6.5),
]

WEAK_ARGUMENTS = [
    ("I think social media is probably bad for kids because teenagers seem unhappy these days.", 2.1),
    ("We should ban cars because someone I know got in an accident once.", 1.2),
    ("The economy might get better if we perhaps consider possibly restructuring some things.", 2.8),
    ("Everyone knows that education is important for success in life.", 3.5),
]


def build_strength_dataset(n: int = 600) -> list:
    """Generate scored argument examples."""
    pool = STRONG_ARGUMENTS + MODERATE_ARGUMENTS + WEAK_ARGUMENTS
    examples = []

    for _ in range(n):
        base_text, base_score = random.choice(pool)
        # Add slight noise
        noise = random.uniform(-0.5, 0.5)
        score = max(0.0, min(10.0, base_score + noise))
        # Slightly corrupt text randomly
        if random.random() < 0.3:
            words = base_text.split()
            idx = random.randint(0, len(words) - 1)
            words[idx] = words[idx] + ","
            base_text = " ".join(words)
        examples.append({"text": base_text, "score": score})

    return examples


all_data = build_strength_dataset(600)
random.shuffle(all_data)
n = len(all_data)
train_data = all_data[:int(n * 0.70)]
val_data = all_data[int(n * 0.70):int(n * 0.85)]
test_data = all_data[int(n * 0.85):]

raw_dataset = DatasetDict({
    "train": Dataset.from_list(train_data),
    "validation": Dataset.from_list(val_data),
    "test": Dataset.from_list(test_data),
})

print(f"Dataset: {raw_dataset}")
print(f"Score range: {min(d['score'] for d in all_data):.1f} – {max(d['score'] for d in all_data):.1f}")

# ─────────────────────────────────────────────────────────────────────────────
# Cell 5: Tokenize
# ─────────────────────────────────────────────────────────────────────────────

tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)


def tokenize(examples):
    tok = tokenizer(
        examples["text"],
        truncation=True,
        max_length=MAX_LEN,
        padding="max_length",
    )
    tok["labels"] = examples["score"]
    return tok


tokenized = raw_dataset.map(tokenize, batched=True, remove_columns=["text"])
print("Tokenized:", tokenized)

# ─────────────────────────────────────────────────────────────────────────────
# Cell 6: Train
# ─────────────────────────────────────────────────────────────────────────────

from transformers import AutoConfig, TrainingArguments, Trainer
import evaluate
from scipy.stats import pearsonr

config = AutoConfig.from_pretrained(MODEL_NAME)
model = RobertaForStrengthRegression(config)

# Load pre-trained weights
pretrained = AutoModel.from_pretrained(MODEL_NAME)
model.roberta.load_state_dict(pretrained.state_dict())
del pretrained

print(f"Model parameters: {model.num_parameters():,}")


def compute_metrics(p):
    preds, labels = p
    preds = torch.sigmoid(torch.tensor(preds)) * 10.0
    preds = preds.numpy().squeeze()
    mse = float(np.mean((preds - labels) ** 2))
    mae = float(np.mean(np.abs(preds - labels)))
    r, _ = pearsonr(preds, labels)
    return {"mse": mse, "mae": mae, "pearson_r": r}


training_args = TrainingArguments(
    output_dir=OUTPUT_DIR,
    evaluation_strategy="epoch",
    save_strategy="epoch",
    learning_rate=LR,
    per_device_train_batch_size=BATCH_SIZE,
    per_device_eval_batch_size=BATCH_SIZE,
    num_train_epochs=NUM_EPOCHS,
    weight_decay=0.01,
    warmup_ratio=WARMUP_RATIO,
    load_best_model_at_end=True,
    metric_for_best_model="mae",
    greater_is_better=False,
    fp16=FP16,
    report_to="none",
    logging_steps=25,
    save_total_limit=2,
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized["train"],
    eval_dataset=tokenized["validation"],
    tokenizer=tokenizer,
    compute_metrics=compute_metrics,
)

trainer.train()
results = trainer.evaluate(tokenized["test"])
print("Test results:", results)

# ─────────────────────────────────────────────────────────────────────────────
# Cell 7: Export ONNX
# ─────────────────────────────────────────────────────────────────────────────

Path(ONNX_OUTPUT).mkdir(parents=True, exist_ok=True)
tokenizer.save_pretrained(f"{ONNX_OUTPUT}/tokenizer")

device = "cuda" if torch.cuda.is_available() else "cpu"
model.eval()
model.to(device)

dummy = tokenizer(
    "This argument is supported by strong empirical evidence.",
    return_tensors="pt",
    truncation=True,
    max_length=MAX_LEN,
    padding="max_length",
)
dummy = {k: v.to(device) for k, v in dummy.items()}

# Wrapper class for ONNX export (returns only score tensor)
class ScorerWrapper(nn.Module):
    def __init__(self, m):
        super().__init__()
        self.m = m
    def forward(self, input_ids, attention_mask):
        return self.m(input_ids=input_ids, attention_mask=attention_mask)

wrapper = ScorerWrapper(model)
onnx_path = f"{ONNX_OUTPUT}/model.onnx"

torch.onnx.export(
    wrapper,
    (dummy["input_ids"], dummy["attention_mask"]),
    onnx_path,
    input_names=["input_ids", "attention_mask"],
    output_names=["score"],
    dynamic_axes={
        "input_ids": {0: "batch"},
        "attention_mask": {0: "batch"},
        "score": {0: "batch"},
    },
    opset_version=14,
)

print(f"✅ Scorer ONNX exported: {onnx_path}")
print(f"   Size: {os.path.getsize(onnx_path) / 1e6:.1f} MB")

print("""
─────────────────────────────────────────────────────
NEXT STEPS:
1. Download /content/scorer_onnx/
2. Place model.onnx → backend/models/scorer/model.onnx
3. Place tokenizer/ → backend/models/scorer/tokenizer/
4. Restart backend — auto-detects and loads scorer
─────────────────────────────────────────────────────
""")
