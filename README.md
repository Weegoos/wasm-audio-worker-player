# WASM Audio Processor Core 🎧

Высокопроизводительный аудиодвижок для браузера, сочетающий низкоуровневую обработку сигналов на **C++ (WebAssembly)**, фоновые вычисления в **Web Workers** и визуализацию реального времени через **Web Audio API**.

Проект оптимизирован под работу с большими аудиофайлами (30+ минут) без блокировки главного (UI) потока браузера.

---

## 🚀 Ключевые фичи

* **Фоновая WASM-обработка:** Вычисления (фильтрация, обрезка) вынесены в `audio.worker.js`.
* **Zero-Copy Memory Transfer:** Буферы передаются между потоками как `Transferable Objects` за 0 мс.
* **Оптимизированный рендеринг волны:** Диаграмма рендерится через предварительно сгенерированный легковесный кэш (Downsampling), что снижает нагрузку на CPU до ~0% при анимации.
* **Анализ частот (FFT):** Спектрограмма реального времени при воспроизведении.
* **Точный таймер:** Отображение текущей позиции трека в формате `ЧЧ:ММ:СС`.

---

## 🛠 Архитектура проекта

```text
├── public/
│   ├── index.html          # Главный UI-интерфейс, плеер и логика отрисовки
│   ├── audio.worker.js     # Web Worker, управляющий жизненным циклом WASM
│   ├── audio_processor.js  # Автосгенерированный Emscripten-клей (JS)
│   └── audio_processor.wasm# Скомпилированный бинарный код C++
├── src/
│   └── main.cpp            # Исходный код аудио-фильтров на C++
└── .gitignore              # Исключение тяжелых .wav/.mp3 треков из Git

```

## 🔧 Компиляция C++ ядра (Emscripten)

```bash
emcc src/main.cpp \
  -O3 \
  -s WASM=1 \
  -s EXPORTED_FUNCTIONS="['_allocateBuffer', '_clearBuffer', '_getBufferPointer', '_getBufferSize', '_applyBassFilter', '_cropAudio', '_malloc', '_free']" \
  -s EXPORTED_RUNTIME_METHODS="['cwrap']" \
  -s SINGLE_FILE=0 \
  -o public/audio_processor.js
