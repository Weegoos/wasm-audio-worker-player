#include <emscripten/bind.h>
#include <vector>
#include <cmath>
#include <algorithm>

using namespace emscripten;

// Глобальный буфер аудио
std::vector<float> audioBuffer;

// Функция очистки
void clearBuffer() {
    audioBuffer.clear();
}

// Функция выделения памяти
uintptr_t allocateBuffer(int size) {
    audioBuffer.resize(size, 0.0f);
    return reinterpret_cast<uintptr_t>(audioBuffer.data());
}

// Функция получения размера
int getBufferSize() {
    return (int)audioBuffer.size();
}

// Функция обрезки
void cropAudio(int startSample, int endSample) {
    if (startSample < 0 || endSample > (int)audioBuffer.size() || startSample >= endSample) {
        return;
    }
    std::vector<float> cropped(audioBuffer.begin() + startSample, audioBuffer.begin() + endSample);
    audioBuffer = std::move(cropped);
}

// Функция EQ
void applyEQ(float lowGain, float midGain, float highGain, float sampleRate) {
    if (audioBuffer.empty()) return;

    int size = (int)audioBuffer.size();
    
    float lowCutoff = 200.0f;
    float highCutoff = 5000.0f;

    float wcLow = 2.0f * 3.14159265f * lowCutoff / sampleRate;
    float alphaLow = wcLow / (wcLow + 1.0f);

    float wcHigh = 2.0f * 3.14159265f * highCutoff / sampleRate;
    float alphaHigh = 1.0f / (wcHigh + 1.0f);

    float lowHistory = 0.0f;
    float highHistory = 0.0f;

    for (int i = 0; i < size; i++) {
        float input = audioBuffer[i];

        lowHistory += alphaLow * (input - lowHistory);
        float lowComponent = lowHistory;

        highHistory = alphaHigh * (highHistory + input - (i > 0 ? audioBuffer[i-1] : input));
        float highComponent = input - highHistory;

        float midComponent = input - lowComponent - highComponent;

        float output = (lowComponent * lowGain) + (midComponent * midGain) + (highComponent * highGain);

        if (output > 1.0f) output = 1.0f;
        if (output < -1.0f) output = -1.0f; 

        audioBuffer[i] = output;
    }
}

// Все привязки теперь находятся внутри одного блока
EMSCRIPTEN_BINDINGS(audio_module) {
    function("clearBuffer", &clearBuffer);
    function("allocateBuffer", &allocateBuffer);
    function("getBufferSize", &getBufferSize);
    function("cropAudio", &cropAudio);
    function("applyEQ", &applyEQ);
}