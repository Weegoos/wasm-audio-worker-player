importScripts('audio_processor.js');

let wasmModule = null;
const undoStack = [];
const redoStack = [];
const MAX_STACK_SIZE = 10; 

Module.onRuntimeInitialized = function() {
    wasmModule = Module;
    postMessage({ type: 'WASM_READY' });
};

function saveState(currentBuffer) {
    if (undoStack.length >= MAX_STACK_SIZE) undoStack.shift(); 
    undoStack.push(new Float32Array(currentBuffer));
    redoStack.length = 0; 
}

function getWasmBufferData() {
    const size = wasmModule.getBufferSize();
    const ptr = wasmModule.allocateBuffer(size); 
    return new Float32Array(wasmModule.HEAPF32.buffer, ptr, size);
}

function updateWasmBufferFromJS(jsArray) {
    const ptr = wasmModule.allocateBuffer(jsArray.length);
    wasmModule.HEAPF32.set(jsArray, ptr / 4);
}

onmessage = function(e) {
    if (!wasmModule) return;
    const { type, data } = e.data;

    switch(type) {
        case 'ALLOCATE_AND_LOAD':
            wasmModule.clearBuffer();
            undoStack.length = 0;
            redoStack.length = 0;
            updateWasmBufferFromJS(data);
            postMessage({ type: 'BUFFER_UPDATED', buffer: new Float32Array(getWasmBufferData()) });
            break;

        case 'APPLY_EQ':
            saveState(getWasmBufferData());
            wasmModule.applyEQ(data.low, data.mid, data.high, data.sampleRate);
            postMessage({ type: 'FILTER_APPLIED', buffer: new Float32Array(getWasmBufferData()), canUndo: true, canRedo: false });
            break;

        case 'CROP_AUDIO':
            // 1. Выполняем обрезку
            wasmModule.cropAudio(data.start, data.end);
            
            // 2. ВАЖНО: получаем НОВЫЙ размер после обрезки
            const newSize = wasmModule.getBufferSize();
            const ptr = wasmModule.allocateBuffer(newSize); // Получаем актуальный указатель
            
            // 3. Создаем новый массив из обновленной памяти
            const croppedBuffer = new Float32Array(wasmModule.HEAPF32.buffer, ptr, newSize);
            
            // 4. Отправляем копию в основной поток
            postMessage({ type: 'AUDIO_CROPPED', buffer: new Float32Array(croppedBuffer) });
            break;

        case 'UNDO':
            if (undoStack.length > 0) {
                redoStack.push(new Float32Array(getWasmBufferData()));
                updateWasmBufferFromJS(undoStack.pop());
                postMessage({ type: 'HISTORY_CHANGED', buffer: new Float32Array(getWasmBufferData()), canUndo: undoStack.length > 0, canRedo: true });
            }
            break;

        case 'REDO':
            if (redoStack.length > 0) {
                undoStack.push(new Float32Array(getWasmBufferData()));
                updateWasmBufferFromJS(redoStack.pop());
                postMessage({ type: 'HISTORY_CHANGED', buffer: new Float32Array(getWasmBufferData()), canUndo: true, canRedo: redoStack.length > 0 });
            }
            break;
    }
};