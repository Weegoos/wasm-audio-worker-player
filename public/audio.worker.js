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
    // Возвращаем копию, чтобы избежать проблем с изменением памяти
    return new Float32Array(wasmModule.HEAPF32.buffer, ptr, size).slice();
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
            postMessage({ type: 'BUFFER_UPDATED', buffer: getWasmBufferData() });
            break;

        case 'APPLY_EQ':
            saveState(getWasmBufferData());
            wasmModule.applyEQ(data.low, data.mid, data.high, data.sampleRate);
            postMessage({ type: 'FILTER_APPLIED', buffer: getWasmBufferData(), canUndo: true, canRedo: false });
            break;

        case 'CROP_AUDIO':
            // 1. Сохраняем состояние ПЕРЕД обрезкой для возможности Undo
            saveState(getWasmBufferData());
            
            // 2. Выполняем обрезку
            wasmModule.cropAudio(data.start, data.end);
            
            // 3. Отправляем обновленный буфер
            postMessage({ type: 'AUDIO_CROPPED', buffer: getWasmBufferData() });
            break;

        case 'UNDO':
            if (undoStack.length > 0) {
                // Сохраняем текущее в Redo перед тем, как откатиться
                redoStack.push(getWasmBufferData());
                
                const previousState = undoStack.pop();
                updateWasmBufferFromJS(previousState);

                postMessage({ 
                    type: 'HISTORY_CHANGED', 
                    buffer: getWasmBufferData(), 
                    canUndo: undoStack.length > 0, 
                    canRedo: true 
                });
            }
            break;

        case 'REDO':
            if (redoStack.length > 0) {
                undoStack.push(getWasmBufferData());
                
                const nextState = redoStack.pop();
                updateWasmBufferFromJS(nextState);
                
                postMessage({ 
                    type: 'HISTORY_CHANGED', 
                    buffer: getWasmBufferData(), 
                    canUndo: true, 
                    canRedo: redoStack.length > 0 
                });
            }
            break;
    }
};