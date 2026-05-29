import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './index.css';

const API_BASE = "http://localhost:8000";

function App() {
    const [step, setStep] = useState(1);
    const [file, setFile] = useState(null);
    const [extractedText, setExtractedText] = useState('');
    const [models, setModels] = useState(['qwen2.5:7b', 'llama3']);
    const [selectedModel, setSelectedModel] = useState('qwen2.5:7b');
    const [columns, setColumns] = useState([]);
    const [newColumn, setNewColumn] = useState('');
    const [instruction, setInstruction] = useState('');
    const [dataset, setDataset] = useState([]);
    const [meta, setMeta] = useState(null);
    
    const [loadingText, setLoadingText] = useState(false);
    const [loadingCols, setLoadingCols] = useState(false);
    const [loadingGen, setLoadingGen] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Fetch models on mount
    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await axios.get(`${API_BASE}/api/etl/models`);
                if (res.data && res.data.models) {
                    setModels(res.data.models);
                    if (res.data.models.length > 0) {
                        setSelectedModel(res.data.models[0]);
                    }
                }
            } catch (e) {
                console.error("Error fetching models, using defaults", e);
            }
        };
        fetchModels();
    }, []);

    const handleFileUpload = async (e) => {
        const uploadedFile = e.target.files[0];
        if (!uploadedFile) return;
        setFile(uploadedFile);
        setLoadingText(true);
        setErrorMsg('');
        const formData = new FormData();
        formData.append('file', uploadedFile);

        try {
            const res = await axios.post(`${API_BASE}/api/etl/extract-text`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setExtractedText(res.data.text || '');
            setStep(2); // Automatically proceed to step 2 after text is extracted
        } catch (err) {
            setErrorMsg(err.response?.data?.detail || 'Ошибка при извлечении текста из файла.');
        } finally {
            setLoadingText(false);
        }
    };

    const handleSuggestColumns = async () => {
        if (!extractedText.trim()) {
            setErrorMsg('Пожалуйста, загрузите файл или введите текст вручную.');
            return;
        }
        setLoadingCols(true);
        setErrorMsg('');
        try {
            const res = await axios.post(`${API_BASE}/api/etl/suggest-columns`, {
                text: extractedText,
                model: selectedModel
            });
            if (res.data && res.data.columns) {
                setColumns(res.data.columns);
            } else {
                setErrorMsg('Модель не смогла предложить колонки. Попробуйте ввести вручную.');
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.detail || 'Ошибка при генерации колонок.');
        } finally {
            setLoadingCols(false);
        }
    };

    const addCustomColumn = () => {
        const trimmed = newColumn.trim();
        if (trimmed && !columns.includes(trimmed)) {
            setColumns([...columns, trimmed]);
            setNewColumn('');
        }
    };

    const removeColumn = (colToRemove) => {
        setColumns(columns.filter(c => c !== colToRemove));
    };

    const handleGenerateDataset = async () => {
        if (!extractedText.trim()) {
            setErrorMsg('Текст для анализа пуст.');
            return;
        }
        if (columns.length === 0) {
            setErrorMsg('Добавьте хотя бы одну колонку для генерации датасета.');
            return;
        }
        setLoadingGen(true);
        setErrorMsg('');
        try {
            const res = await axios.post(`${API_BASE}/api/etl/generate-dataset`, {
                text: extractedText,
                columns: columns,
                model: selectedModel,
                instruction: instruction
            });
            setDataset(res.data.dataset || []);
            setMeta(res.data.meta || null);
            setStep(3); // Proceed to the results step
        } catch (err) {
            setErrorMsg(err.response?.data?.detail || 'Ошибка при генерации датасета.');
        } finally {
            setLoadingGen(false);
        }
    };

    const downloadJson = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataset, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `dataset_${Date.now()}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(JSON.stringify(dataset, null, 2));
        alert('Датасет скопирован в буфер обмена!');
    };

    return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-dark)' }}>
            {/* Header */}
            <header style={{ display: 'flex', justifyContent: 'space-between', padding: '20px 8%', alignItems: 'center', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-panel-light)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <span style={{ fontSize: '24px', fontWeight: 'bold', color: '#fff', letterSpacing: '-1.5px' }}>ANAPIE <span style={{ fontWeight: '400', color: 'var(--text-muted)', fontSize: '18px' }}>OSNOVA</span></span>
                </div>
                <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                    <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Локальный ИИ Конструктор Датасетов</span>
                </div>
            </header>

            {/* Main content */}
            <main style={{ flex: 1, padding: '40px 8%', display: 'flex', flexDirection: 'column', gap: '30px' }}>
                
                {/* Error Banner */}
                {errorMsg && (
                    <div style={{ padding: '15px 20px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgb(239, 68, 68)', borderRadius: '12px', color: 'rgb(239, 68, 68)', fontSize: '14px' }}>
                        ⚠️ {errorMsg}
                    </div>
                )}

                {/* Progress Indicators */}
                <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: '800px', margin: '0 auto', width: '100%', gap: '10px' }}>
                    {[
                        { num: 1, label: 'Загрузка и парсинг текста' },
                        { num: 2, label: 'Колонки и настройки ИИ' },
                        { num: 3, label: 'Полученный датасет' }
                    ].map(s => (
                        <div key={s.num} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => { if(s.num <= step || (s.num === 2 && extractedText)) setStep(s.num) }}>
                            <div style={{
                                width: '32px', height: '32px', borderRadius: '50%',
                                background: step === s.num ? '#fff' : (step > s.num ? '#22c55e' : 'rgba(255,255,255,0.05)'),
                                color: step === s.num ? '#000' : '#fff',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px',
                                border: '1px solid ' + (step === s.num ? '#fff' : 'var(--border-color)'),
                                transition: 'all 0.3s'
                            }}>
                                {step > s.num ? '✓' : s.num}
                            </div>
                            <span style={{ fontSize: '14px', fontWeight: step === s.num ? 'bold' : 'normal', color: step === s.num ? '#fff' : 'var(--text-muted)' }}>
                                {s.label}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Step 1: Text extraction */}
                {step === 1 && (
                    <div className="main-panel" style={{ maxWidth: '900px', margin: '0 auto', width: '100%' }}>
                        <h2 style={{ fontSize: '24px', marginBottom: '20px', fontWeight: '600', letterSpacing: '-0.8px' }}>Шаг 1: Извлечение текста из документа</h2>
                        
                        <div className="panel-grid" style={{ gridTemplateColumns: '1fr' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '10px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    Загрузите документ (PDF, DOCX, CSV, XLSX, PNG, JPG, TXT):
                                </label>
                                <div className="drop-zone" style={{ padding: '40px', position: 'relative' }}>
                                    <input 
                                        type="file" 
                                        onChange={handleFileUpload} 
                                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} 
                                    />
                                    {loadingText ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                                            <div className="spinner" style={{ width: '30px', height: '30px', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                                            <span>Распознавание текста через ИИ...</span>
                                        </div>
                                    ) : (
                                        <div>
                                            <span style={{ fontSize: '32px', display: 'block', marginBottom: '10px' }}>📄</span>
                                            <span style={{ fontWeight: '600', display: 'block', marginBottom: '5px' }}>
                                                {file ? file.name : "Нажмите или перетащите файл сюда"}
                                            </span>
                                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Поддерживаются текстовые файлы, таблицы и изображения</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={{ marginTop: '10px' }}>
                                <label style={{ display: 'block', marginBottom: '10px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    Или вставьте сырой текст вручную:
                                </label>
                                <textarea 
                                    value={extractedText}
                                    onChange={(e) => setExtractedText(e.target.value)}
                                    placeholder="Вставьте текст документа сюда..."
                                    style={{
                                        width: '100%', height: '250px', background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid var(--border-color)', borderRadius: '12px', color: '#fff',
                                        padding: '15px', outline: 'none', resize: 'vertical', fontSize: '14px', lineHeight: '1.6'
                                    }}
                                />
                            </div>
                        </div>

                        {extractedText && (
                            <div style={{ marginTop: '25px', display: 'flex', justifyContent: 'flex-end' }}>
                                <button className="btn-main btn-create-solid" onClick={() => setStep(2)}>
                                    Далее (Настройка колонок) →
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 2: Columns suggestions & model */}
                {step === 2 && (
                    <div className="main-panel" style={{ maxWidth: '900px', margin: '0 auto', width: '100%' }}>
                        <h2 style={{ fontSize: '24px', marginBottom: '20px', fontWeight: '600', letterSpacing: '-0.8px' }}>Шаг 2: Колонки и настройки ИИ</h2>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '35px', marginBottom: '30px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '10px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    1. Локальная LLM модель (Ollama):
                                </label>
                                <select 
                                    value={selectedModel}
                                    onChange={(e) => setSelectedModel(e.target.value)}
                                    style={{
                                        width: '100%', padding: '12px 15px', background: 'var(--bg-panel-light)',
                                        border: '1px solid var(--border-color)', borderRadius: '10px', color: '#fff',
                                        outline: 'none', fontSize: '14px'
                                    }}
                                >
                                    {models.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                            
                            <div>
                                <label style={{ display: 'block', marginBottom: '10px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    2. Авто-подбор структуры:
                                </label>
                                <button 
                                    className="btn-main btn-ai-solid" 
                                    style={{ width: '100%', padding: '12px' }}
                                    onClick={handleSuggestColumns}
                                    disabled={loadingCols}
                                >
                                    {loadingCols ? 'Анализ структуры...' : '✨ Подобрать колонки через ИИ'}
                                </button>
                            </div>
                        </div>

                        <div style={{ marginBottom: '30px' }}>
                            <label style={{ display: 'block', marginBottom: '12px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                Колонки будущего датасета (ключи в таблице):
                            </label>
                            
                            {columns.length > 0 ? (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '15px', padding: '15px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
                                    {columns.map(col => (
                                        <div key={col} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.07)', border: '1px solid var(--border-color)', padding: '6px 14px', borderRadius: '20px', fontSize: '13px' }}>
                                            <span>{col}</span>
                                            <span 
                                                onClick={() => removeColumn(col)} 
                                                style={{ cursor: 'pointer', color: 'rgb(239, 68, 68)', fontWeight: 'bold', fontSize: '14px', paddingLeft: '4px' }}
                                                title="Удалить колонку"
                                            >
                                                ×
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '15px', fontStyle: 'italic' }}>
                                    Список колонок пуст. Используйте автоматический подбор или добавьте вручную ниже.
                                </p>
                            )}

                            {/* Add manual column */}
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <input 
                                    type="text" 
                                    value={newColumn}
                                    onChange={e => setNewColumn(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && addCustomColumn()}
                                    placeholder="Название новой колонки (например: Цена)"
                                    style={{
                                        flex: 1, padding: '12px 15px', background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid var(--border-color)', borderRadius: '10px', color: '#fff',
                                        outline: 'none', fontSize: '14px'
                                    }}
                                />
                                <button className="btn-main btn-ai-solid" onClick={addCustomColumn} style={{ borderRadius: '10px', padding: '12px 20px' }}>
                                    Добавить
                                </button>
                            </div>
                        </div>

                        {/* Extra instructions */}
                        <div style={{ marginBottom: '30px' }}>
                            <label style={{ display: 'block', marginBottom: '10px', fontSize: '14px', color: 'var(--text-muted)' }}>
                                Дополнительное указание для ИИ при разметке (необязательно):
                            </label>
                            <input 
                                type="text"
                                value={instruction}
                                onChange={e => setInstruction(e.target.value)}
                                placeholder="Например: Извлекать только данные по продажам за май 2026 года..."
                                style={{
                                    width: '100%', padding: '12px 15px', background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid var(--border-color)', borderRadius: '10px', color: '#fff',
                                    outline: 'none', fontSize: '14px'
                                }}
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <button className="back-btn" onClick={() => setStep(1)}>
                                ← Назад к тексту
                            </button>
                            
                            <button 
                                className="btn-main btn-create-solid" 
                                onClick={handleGenerateDataset}
                                disabled={loadingGen || columns.length === 0}
                            >
                                {loadingGen ? (
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid rgba(0,0,0,0.1)', borderTopColor: '#000', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                                        <span>Генерация датасета...</span>
                                    </div>
                                ) : '⚡ Сгенерировать датасет ИИ'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Step 3: Resulting Dataset */}
                {step === 3 && (
                    <div className="main-panel" style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
                            <div>
                                <h2 style={{ fontSize: '24px', fontWeight: '600', letterSpacing: '-0.8px' }}>Готовый датасет</h2>
                                {meta && (
                                    <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                                        Тип документа: <strong style={{ color: '#fff' }}>{meta.doc_type}</strong> | 
                                        Обработано чанков: <strong style={{ color: '#fff' }}>{meta.chunks_ok}/{meta.chunks_total}</strong> | 
                                        Всего строк: <strong style={{ color: '#fff' }}>{dataset.length}</strong>
                                    </p>
                                )}
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button className="btn-main btn-ai-solid" onClick={copyToClipboard} style={{ padding: '10px 20px', borderRadius: '10px', fontSize: '13px' }}>
                                    📋 Скопировать JSON
                                </button>
                                <button className="btn-main btn-create-solid" onClick={downloadJson} style={{ padding: '10px 20px', borderRadius: '10px', fontSize: '13px' }}>
                                    📥 Скачать файл .JSON
                                </button>
                            </div>
                        </div>

                        {/* Dataset Render Area */}
                        {dataset.length > 0 ? (
                            <div style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '12px', background: 'var(--bg-panel-light)', marginBottom: '30px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                                    <thead>
                                        <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)' }}>
                                            <th style={{ padding: '14px 18px', color: 'var(--text-muted)', fontWeight: '600', width: '60px' }}>№</th>
                                            {columns.map(col => (
                                                <th key={col} style={{ padding: '14px 18px', color: '#fff', fontWeight: '600' }}>{col}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dataset.map((row, idx) => (
                                            <tr key={idx} style={{ borderBottom: idx === dataset.length - 1 ? 'none' : '1px solid rgba(255,255,255,0.05)', transition: 'background 0.2s' }}>
                                                <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>{idx + 1}</td>
                                                {columns.map(col => (
                                                    <td key={col} style={{ padding: '14px 18px', color: row[col] === null ? 'var(--text-muted)' : '#fff' }}>
                                                        {row[col] === null ? 'null' : String(row[col])}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div style={{ padding: '50px', textAlign: 'center', border: '1px dashed var(--border-color)', borderRadius: '12px', background: 'rgba(255,255,255,0.01)', marginBottom: '30px' }}>
                                <span style={{ fontSize: '32px' }}>🤔</span>
                                <p style={{ marginTop: '10px', fontWeight: '600' }}>Датасет пуст</p>
                                <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '5px' }}>ИИ не смог извлечь записи с заданными колонками. Попробуйте скорректировать названия колонок или дополнительное указание.</p>
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <button className="back-btn" onClick={() => setStep(2)}>
                                ← Изменить колонки
                            </button>
                            
                            <button className="btn-main btn-ai-solid" onClick={() => { setStep(1); setFile(null); setExtractedText(''); setColumns([]); setDataset([]); setMeta(null); }}>
                                🔄 Создать новый датасет
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {/* CSS Animation injection */}
            <style>{`
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                .spinner {
                    border-radius: 50%;
                }
            `}</style>

            {/* Footer */}
            <footer style={{ padding: '30px 8%', background: 'var(--bg-panel-light)', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                <span>ANAPIE OSNOVA — Учебный проект по ETL-генерации датасетов</span>
                <span>2026</span>
            </footer>
        </div>
    );
}

export default App;