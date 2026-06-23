// Импортируем автосгенерированный Emscripten скрипт внутрь Воркера
importScripts('audio_processor.js');

let wasmModule = null;

// Ждем инициализации WASM внутри потока Воркера
Module.onRuntimeInitialized = () => {
    wasmModule = Module;
    // Сообщаем главному потоку, что WASM готов к работе в фоне
    postMessage({ type: 'WASM_READY' });
};

// Слушаем команды от главного UI-потока
onmessage = function(e) {
    const { type, data } = e.data;

    if (!wasmModule) return;

    switch(type) {
        case 'ALLOCATE_AND_LOAD': {
            wasmModule.clearBuffer();
            const pointer = wasmModule.allocateBuffer(data.length);
            
            // Безопасное получение кучи из контекста воркера
            const heap = Module.HEAPF32 || wasmModule.HEAPF32 || self.HEAPF32 || globalThis.HEAPF32;
            if (!heap) {
                console.error("WASM HEAPF32 не найден в Воркере!");
                return;
            }
            
            heap.set(data, pointer >> 2);
            sendBufferBack('BUFFER_UPDATED');
            break;
        }

        case 'APPLY_BASS': {
            wasmModule.applyBassFilter(data);
            sendBufferBack('FILTER_APPLIED');
            break;
        }

        case 'CROP_AUDIO': {
            const { start, end } = data;
            wasmModule.cropAudio(start, end);
            sendBufferBack('AUDIO_CROPPED');
            break;
        }
    }
};

function sendBufferBack(statusType) {
    const ptr = wasmModule.getBufferPointer();
    const size = wasmModule.getBufferSize();
    
    const heap = Module.HEAPF32 || wasmModule.HEAPF32 || self.HEAPF32 || globalThis.HEAPF32;
    
    // Делаем независимый слепок кучи
    const audioData = new Float32Array(heap.buffer, ptr, size);
    const bufferToSend = new Float32Array(audioData);

    // Передаем как Transferable Object (0 мс задержки)
    postMessage({
        type: statusType,
        buffer: bufferToSend
    }, [bufferToSend.buffer]);
}