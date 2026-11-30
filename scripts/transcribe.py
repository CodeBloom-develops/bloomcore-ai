import json, sys
from faster_whisper import WhisperModel
# Cache only. Never downloads models or transmits recordings.
model = WhisperModel(sys.argv[1], device='cpu', compute_type='int8', local_files_only=True)
segments, _ = model.transcribe(sys.argv[2], beam_size=1)
print(json.dumps({'text': ' '.join(s.text.strip() for s in segments)}, ensure_ascii=True))
