import io
import json
import sys
import speech_recognition as sr


def main() -> None:
    wav_bytes = sys.stdin.buffer.read()
    if not wav_bytes:
        print(json.dumps({"ok": False, "error": "empty audio"}))
        return
    rec = sr.Recognizer()
    try:
        with sr.AudioFile(io.BytesIO(wav_bytes)) as source:
            audio = rec.record(source)
        text = rec.recognize_google(audio, language="vi-VN")
        print(json.dumps({"ok": True, "text": text}, ensure_ascii=False))
    except sr.UnknownValueError:
        print(json.dumps({"ok": False, "error": "không nghe rõ"}, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
