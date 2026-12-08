import * as Speech from 'expo-speech';

/** Đọc to bằng giọng Trung Quốc (thay cho Web Speech API của website). */
export function speak(text: string, rate = 0.85) {
  if (!text) return;
  Speech.stop();
  Speech.speak(text, { language: 'zh-CN', rate });
}
