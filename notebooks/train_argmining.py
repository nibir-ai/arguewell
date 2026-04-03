# ArgueWell — Argument Mining Training Script
# Run on Google Colab with T4 GPU
# Exports to ONNX for production use

# ─────────────────────────────────────────────────────────────────────────────
# Cell 1: Install dependencies
# ─────────────────────────────────────────────────────────────────────────────

# !pip install -q transformers datasets seqeval torch accelerate onnx onnxruntime

# ─────────────────────────────────────────────────────────────────────────────
# Cell 2: Configuration
# ─────────────────────────────────────────────────────────────────────────────

import os
import json
import random
import numpy as np
import torch
from pathlib import Path

# Config
MODEL_NAME = "roberta-base"
OUTPUT_DIR = "/content/argmining_model"
ONNX_OUTPUT = "/content/argmining_onnx"
MAX_LEN = 512
BATCH_SIZE = 16
NUM_EPOCHS = 5
LR = 2e-5
WARMUP_RATIO = 0.1
FP16 = True  # T4 supports fp16

# Labels (B-I-O scheme)
LABELS = [
    "O",
    "B-CLAIM", "I-CLAIM",
    "B-PREMISE", "I-PREMISE",
    "B-EVIDENCE", "I-EVIDENCE",
    "B-WARRANT", "I-WARRANT",
]
LABEL2ID = {l: i for i, l in enumerate(LABELS)}
ID2LABEL = {i: l for i, l in enumerate(LABELS)}
NUM_LABELS = len(LABELS)

print(f"Labels: {LABELS}")
print(f"Device: {'cuda' if torch.cuda.is_available() else 'cpu'}")

# ─────────────────────────────────────────────────────────────────────────────
# Cell 3: Synthetic Dataset Generator (fallback when IBM dataset unavailable)
# ─────────────────────────────────────────────────────────────────────────────

SYNTHETIC_TEMPLATES = [
    {
        "claim": "Universal basic income would reduce poverty and income inequality.",
        "premise": "Current welfare systems leave many people in poverty traps.",
        "evidence": "Studies from Finland and Kenya show UBI pilots improved wellbeing.",
        "warrant": "When basic needs are met, people invest more in education and entrepreneurship.",
    },
    {
        "claim": "Social media is harmful to teenage mental health.",
        "premise": "Teenagers spend an average of 7 hours daily on social media platforms.",
        "evidence": "Meta's internal research showed Instagram worsens body image for 32% of teen girls.",
        "warrant": "Excessive comparison to curated content creates unrealistic beauty standards.",
    },
    {
        "claim": "Nuclear energy is essential for achieving net-zero carbon emissions.",
        "premise": "Renewables alone cannot provide the baseload power needed for industrialized nations.",
        "evidence": "France generates 70% of its electricity from nuclear with the lowest grid emissions in Europe.",
        "warrant": "Energy security requires a diversified portfolio that includes firm low-carbon sources.",
    },
    {
        "claim": "Standardized testing should be eliminated from university admissions.",
        "premise": "SAT scores correlate strongly with family income rather than academic potential.",
        "evidence": "Research from UC system shows GPA is a better predictor of college success than SAT.",
        "warrant": "Admissions criteria should measure what students can learn, not what they have been taught.",
    },
    {
        "claim": "Remote work increases productivity and should become the default arrangement.",
        "premise": "Employees report higher satisfaction and lower stress when working from home.",
        "evidence": "Stanford research found remote workers are 13% more productive than office counterparts.",
        "warrant": "Autonomy over one's work environment reduces cognitive load and improves focus.",
    },
]


def create_synthetic_example(template: dict) -> dict:
    """Create a token-labeled training example from a template."""
    parts = [
        (template["claim"], "CLAIM"),
        (template["premise"], "PREMISE"),
        (template["evidence"], "EVIDENCE"),
        (template["warrant"], "WARRANT"),
    ]
    random.shuffle(parts)

    tokens = []
    labels = []

    for text, label_type in parts:
        words = text.split()
        for j, word in enumerate(words):
            tokens.append(word)
            labels.append(f"{'B' if j == 0 else 'I'}-{label_type}")
        tokens.append(".")
        labels.append("O")

    return {"tokens": tokens, "ner_tags": [LABEL2ID[l] for l in labels]}


def build_synthetic_dataset(n: int = 500):
    """Generate n synthetic examples."""
    examples = []
    for _ in range(n):
        template = random.choice(SYNTHETIC_TEMPLATES)
        # Add slight variation
        noisy_template = {
            k: v + " " + random.choice(["", "Furthermore,", "Additionally,", ""])
            for k, v in template.items()
        }
        examples.append(create_synthetic_example(noisy_template))
    return examples


print("Synthetic dataset generator ready")

# ─────────────────────────────────────────────────────────────────────────────
# Cell 4: Load or generate dataset
# ─────────────────────────────────────────────────────────────────────────────

from datasets import Dataset, DatasetDict
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, add_prefix_space=True)

try:
    # Try loading IBM Debater / PE2016 dataset
    # from datasets import load_dataset
    # raw_dataset = load_dataset("arg_kp", "kpm")  # adjust for actual dataset
    raise ImportError("Using synthetic dataset for this demo")
except Exception as e:
    print(f"Loading synthetic dataset: {e}")
    all_examples = build_synthetic_dataset(600)
    random.shuffle(all_examples)
    n = len(all_examples)
    train_data = all_examples[:int(n * 0.70)]
    val_data = all_examples[int(n * 0.70):int(n * 0.85)]
    test_data = all_examples[int(n * 0.85):]

    raw_dataset = DatasetDict({
        "train": Dataset.from_list(train_data),
        "validation": Dataset.from_list(val_data),
        "test": Dataset.from_list(test_data),
    })

print(f"Dataset: {raw_dataset}")


def tokenize_and_align_labels(examples):
    tokenized = tokenizer(
        examples["tokens"],
        truncation=True,
        max_length=MAX_LEN,
        is_split_into_words=True,
        padding="max_length",
    )
    all_labels = []
    for i, label_ids in enumerate(examples["ner_tags"]):
        word_ids = tokenized.word_ids(batch_index=i)
        prev_word_idx = None
        label_list = []
        for word_idx in word_ids:
            if word_idx is None:
                label_list.append(-100)
            elif word_idx != prev_word_idx:
                label_list.append(label_ids[word_idx] if word_idx < len(label_ids) else -100)
            else:
                # Sub-word tokens: convert B- → I-
                lid = label_ids[word_idx] if word_idx < len(label_ids) else -100
                if lid != -100 and lid % 2 == 1:  # B- tag
                    lid += 1  # → I-
                label_list.append(lid)
            prev_word_idx = word_idx
        all_labels.append(label_list)
    tokenized["labels"] = all_labels
    return tokenized


tokenized_dataset = raw_dataset.map(
    tokenize_and_align_labels,
    batched=True,
    remove_columns=raw_dataset["train"].column_names,
)
print("Tokenization complete:", tokenized_dataset)

# ─────────────────────────────────────────────────────────────────────────────
# Cell 5: Model + Trainer
# ─────────────────────────────────────────────────────────────────────────────

import evaluate
from transformers import (
    AutoModelForTokenClassification,
    DataCollatorForTokenClassification,
    TrainingArguments,
    Trainer,
)

seqeval = evaluate.load("seqeval")

model = AutoModelForTokenClassification.from_pretrained(
    MODEL_NAME,
    num_labels=NUM_LABELS,
    id2label=ID2LABEL,
    label2id=LABEL2ID,
)
print(f"Model parameters: {model.num_parameters():,}")

data_collator = DataCollatorForTokenClassification(tokenizer=tokenizer)


def compute_metrics(p):
    predictions, labels = p
    predictions = np.argmax(predictions, axis=2)
    true_predictions = [
        [ID2LABEL[pred] for pred, lab in zip(prediction, label) if lab != -100]
        for prediction, label in zip(predictions, labels)
    ]
    true_labels = [
        [ID2LABEL[lab] for _, lab in zip(prediction, label) if lab != -100]
        for prediction, label in zip(predictions, labels)
    ]
    results = seqeval.compute(predictions=true_predictions, references=true_labels)
    return {
        "precision": results["overall_precision"],
        "recall": results["overall_recall"],
        "f1": results["overall_f1"],
        "accuracy": results["overall_accuracy"],
    }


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
    metric_for_best_model="f1",
    fp16=FP16,
    report_to="none",  # set to "wandb" if WANDB_API_KEY is set
    logging_steps=50,
    save_total_limit=2,
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized_dataset["train"],
    eval_dataset=tokenized_dataset["validation"],
    tokenizer=tokenizer,
    data_collator=data_collator,
    compute_metrics=compute_metrics,
)

print("Starting training...")
trainer.train()

# Evaluate on test set
results = trainer.evaluate(eval_dataset=tokenized_dataset["test"])
print("Test results:", results)

# ─────────────────────────────────────────────────────────────────────────────
# Cell 6: Export to ONNX
# ─────────────────────────────────────────────────────────────────────────────

import os
import torch
from pathlib import Path

Path(ONNX_OUTPUT).mkdir(parents=True, exist_ok=True)

# Save tokenizer alongside model for inference
tokenizer.save_pretrained(f"{ONNX_OUTPUT}/tokenizer")

# Dummy input for ONNX export
device = "cuda" if torch.cuda.is_available() else "cpu"
model.eval()
model.to(device)

dummy = tokenizer(
    "This is a claim about something important.",
    return_tensors="pt",
    truncation=True,
    max_length=MAX_LEN,
    padding="max_length",
)
dummy = {k: v.to(device) for k, v in dummy.items()}

onnx_path = f"{ONNX_OUTPUT}/model.onnx"

torch.onnx.export(
    model,
    (dummy["input_ids"], dummy["attention_mask"]),
    onnx_path,
    input_names=["input_ids", "attention_mask"],
    output_names=["logits"],
    dynamic_axes={
        "input_ids": {0: "batch", 1: "seq"},
        "attention_mask": {0: "batch", 1: "seq"},
        "logits": {0: "batch", 1: "seq"},
    },
    opset_version=14,
)

print(f"✅ ONNX model exported to {onnx_path}")
print(f"   Model size: {os.path.getsize(onnx_path) / 1e6:.1f} MB")

# Verify ONNX
import onnxruntime as ort
sess = ort.InferenceSession(onnx_path)
outputs = sess.run(None, {
    "input_ids": dummy["input_ids"].cpu().numpy(),
    "attention_mask": dummy["attention_mask"].cpu().numpy(),
})
print(f"   ONNX output shape: {outputs[0].shape} ✅")

# ─────────────────────────────────────────────────────────────────────────────
# Cell 7: Save to Google Drive (optional)
# ─────────────────────────────────────────────────────────────────────────────

# from google.colab import drive
# drive.mount('/content/drive')
# import shutil
# shutil.copytree(ONNX_OUTPUT, '/content/drive/MyDrive/arguewell/argmining')
# print("Saved to Google Drive")

print("""
─────────────────────────────────────────────────────
NEXT STEPS:
1. Download the /content/argmining_onnx/ folder
2. Place model.onnx → backend/models/argmining/model.onnx
3. Place tokenizer/ → backend/models/argmining/tokenizer/
4. Restart backend — it will auto-detect and load the ONNX model
─────────────────────────────────────────────────────
""")
