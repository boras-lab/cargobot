import sys
import json
import argparse
import logging
from faster_whisper import WhisperModel

# Отключаем лишние логи от CTranslate2 и Whisper
logging.getLogger("faster_whisper").setLevel(logging.ERROR)

def main():
    parser = argparse.ArgumentParser(description="Transcribe audio using Faster-Whisper")
    parser.add_argument("--audio", required=True, help="Path to audio file (wav)")
    # Мы оставляем аргумент --model для совместимости с JS, но будем использовать его как размер модели
    parser.add_argument("--model", required=False, default="small", help="Model size (e.g. base, small, medium)")
    parser.add_argument("--prompt", required=False, default="", help="Initial prompt to guide the model")
    parser.add_argument("--language", required=False, default="", help="Force language (e.g. ru, kk)")
    args = parser.parse_args()

    audio_path = args.audio
    model_size = args.model

    try:
        # Инициализируем модель (скачивается автоматически при первом запуске)
        # Для CPU лучше использовать compute_type="int8"
        model = WhisperModel(model_size, device="cpu", compute_type="int8", download_root="models/whisper")
        
        # Запускаем транскрибацию с включенным temperature fallback (чтобы избежать зацикливаний "аааааа")
        transcribe_args = {
            "beam_size": 5,
            "condition_on_previous_text": False
        }
        if args.prompt:
            transcribe_args["initial_prompt"] = args.prompt
        if args.language:
            transcribe_args["language"] = args.language
            
        segments, info = model.transcribe(audio_path, **transcribe_args)
        
        text = " ".join([segment.text for segment in segments]).strip()

        result = {
            "text": text,
            "confidence": info.language_probability,
            "language": info.language
        }
        
        print(json.dumps(result, ensure_ascii=False))

    except Exception as e:
        error_result = {
            "error": str(e),
            "text": "",
            "confidence": 0,
            "language": "unknown"
        }
        print(json.dumps(error_result, ensure_ascii=False))
        sys.exit(1)

if __name__ == "__main__":
    main()
