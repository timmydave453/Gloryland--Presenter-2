"""Build the semantic reference index from the bundled BSB and MiniLM model."""
import argparse
import re

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

parser = argparse.ArgumentParser()
parser.add_argument('tokenizer', help='MiniLM tokenizer.json')
parser.add_argument('--bible', default='data/BSB.txt')
parser.add_argument('--model', default='assets/semantic/model.onnx')
parser.add_argument('--output', default='assets/semantic/verses.bin')
args = parser.parse_args()
tokenizer = Tokenizer.from_file(args.tokenizer)
tokenizer.enable_truncation(max_length=96)
tokenizer.no_padding()
with open(args.bible, encoding='utf-8-sig') as source:
    lines = [line for line in source if line.strip()]
body = [re.sub(r'^[A-Z0-9]{3} \d+:\d+[a-z]?\s*', '', line).strip() for line in lines]
ids = [part.ids for part in tokenizer.encode_batch(body)]
options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
session = ort.InferenceSession(args.model, options, providers=['CPUExecutionProvider'])
result = np.empty((len(ids), 384), dtype=np.int8)
order = sorted(range(len(ids)), key=lambda i: len(ids[i]))
for start in range(0, len(ids), 48):
    batch = order[start:start+48]
    length = max(len(ids[i]) for i in batch)
    tokens = np.zeros((len(batch), length), dtype=np.int64)
    mask = np.zeros_like(tokens)
    for row, i in enumerate(batch):
        tokens[row, :len(ids[i])] = ids[i]
        mask[row, :len(ids[i])] = 1
    vectors = session.run(None, {'input_ids':tokens,'attention_mask':mask,'token_type_ids':np.zeros_like(tokens)})[0]
    pooled = (vectors * mask[..., None]).sum(axis=1) / mask.sum(axis=1)[:, None]
    pooled /= np.maximum(1e-12, np.linalg.norm(pooled, axis=1, keepdims=True))
    result[batch] = np.rint(pooled * 127).astype(np.int8)
    if start % 4800 == 0:
        print(f'{start}/{len(ids)}', flush=True)
result.tofile(args.output)
print(f'Indexed {len(ids)} verses', flush=True)
