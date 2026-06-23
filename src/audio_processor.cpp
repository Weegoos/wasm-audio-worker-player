#include <emscripten/bind.h>
#include <vector>
#include <cmath>
#include <algorithm>

using namespace emscripten;

std::vector<float> audioBuffer;

void clearBuffer() {
    audioBuffer.clear();
}

// Новая функция: C++ сам выделяет память, JS не нужен _malloc!
uintptr_t allocateBuffer(int size) {
    audioBuffer.resize(size);
    return reinterpret_cast<uintptr_t>(audioBuffer.data());
}

void cropAudio(int startSample, int endSample) {
    if (startSample < 0 || endSample > audioBuffer.size() || startSample >= endSample) {
        return; 
    }
    std::vector<float> cropped(audioBuffer.begin() + startSample, audioBuffer.begin() + endSample);
    audioBuffer = std::move(cropped);
}

void applyBassFilter(float gain) {
    if (audioBuffer.empty()) return;

    float alpha = 0.1f; 
    float priorLow = 0.0f;

    for (size_t i = 0; i < audioBuffer.size(); ++i) {
        float currentSample = audioBuffer[i];
        float lowFreq = alpha * currentSample + (1.0f - alpha) * priorLow;
        priorLow = lowFreq;
        float highFreq = currentSample - lowFreq;

        audioBuffer[i] = (lowFreq * gain) + highFreq;
        audioBuffer[i] = std::max(-1.0f, std::min(1.0f, audioBuffer[i]));
    }
}

uintptr_t getBufferPointer() {
    return reinterpret_cast<uintptr_t>(audioBuffer.data());
}

int getBufferSize() {
    return audioBuffer.size();
}

EMSCRIPTEN_BINDINGS(audio_module) {
    function("clearBuffer", &clearBuffer);
    function("allocateBuffer", &allocateBuffer); // Регистрируем её
    function("cropAudio", &cropAudio);
    function("applyBassFilter", &applyBassFilter);
    function("getBufferPointer", &getBufferPointer);
    function("getBufferSize", &getBufferSize);
}