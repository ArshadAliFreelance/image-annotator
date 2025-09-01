
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

interface ImageAnnotation {
    id: string;
    type: 'box';
    label: string;
    box: [number, number, number, number]; // [x_min, y_min, x_max, y_max] normalized
}

const UserManualModal = ({ onClose }: { onClose: () => void }) => {
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [onClose]);

    return (
        <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="manual-title">
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 id="manual-title">Image Annotator User Manual</h3>
                    <button className="modal-close-btn" onClick={onClose} aria-label="Close user manual">×</button>
                </div>
                <div className="modal-body">
                    <p>Welcome! This guide will walk you through the features of the Image Annotator application. This tool leverages AI to automatically detect objects in your images and provides simple but powerful tools for you to review, edit, and create your own annotations.</p>

                    <h4>1. Getting Started: Uploading an Image</h4>
                    <p>To begin, you need to provide an image to the application. The large panel on the left is your workspace. You have two easy ways to upload an image:</p>
                    <ul>
                        <li><strong>Drag and Drop:</strong> Simply drag an image file from your computer and drop it anywhere inside the dashed box.</li>
                        <li><strong>Click to Select:</strong> Click anywhere inside the dashed box to open your system's file selector, and then choose the image file you want to work with.</li>
                    </ul>
                    <p>Once you upload an image, the app will immediately begin analyzing it.</p>

                    <h4>2. Automatic Annotation with AI</h4>
                    <p>As soon as your image is uploaded, the application sends it to the Gemini API for analysis.</p>
                    <ul>
                        <li>A loading indicator will appear in the right-hand panel with the message "Detecting objects...".</li>
                        <li>The AI will identify objects in the image and determine their location.</li>
                        <li>Once complete, the annotations will appear. Bounding boxes will be drawn on your image, and a corresponding list of labeled objects will populate the <strong>Annotations</strong> panel on the right.</li>
                    </ul>

                    <h4>3. Working with Annotations</h4>
                    <p>The application is split into two main panels: the <strong>Image Panel</strong> on the left and the <strong>Annotations Panel</strong> on the right. These panels are interactive and linked together.</p>
                    <ul>
                        <li><strong>Highlighting an Annotation:</strong> To easily identify which box corresponds to which label, simply click on an annotation item in the right-hand list. This will highlight its bounding box on the image with a brighter color. Click the item again to deselect it.</li>
                        <li><strong>Editing a Label:</strong> If you want to change the label of any annotation, just click into its text field in the annotations list and type a new name. The changes are saved automatically.</li>
                        <li><strong>Creating a New Annotation:</strong> If the AI missed an object or you want to add a new box, click and drag on the image to draw a rectangle around the object. A new bounding box will appear on the image, and a new item named "New Object" will be added to the annotations list.</li>
                        <li><strong>Deleting an Annotation:</strong> To remove any annotation, simply click the <strong>×</strong> button to the right of its label in the annotations list.</li>
                    </ul>
                    
                    <h4>4. Managing Your Project</h4>
                    <p>The header of the Annotations Panel contains tools to manage your work.</p>
                    <ul>
                        <li><strong>Download Annotations (JSON):</strong> When you have finished, click the <strong>Download JSON</strong> button. This will save a <code>.json</code> file containing all the annotation data, including labels and precise, normalized coordinates for each bounding box.</li>
                        <li><strong>Clear:</strong> To start over with a new image, click the <strong>Clear</strong> button. This will remove the current image and all of its associated annotations.</li>
                    </ul>

                    <h4>5. Privacy and Data Collection</h4>
                    <p>Your privacy is important. Please be aware of the following:</p>
                    <ul>
                        <li><strong>API Usage:</strong> To provide automatic annotations, the image you upload is sent to the Google Gemini API for processing.</li>
                        <li><strong>Data Storage:</strong> This application does not store your images or annotations on any server. All processing happens in your browser, and the data is lost when you clear the application or close the browser tab.</li>
                        <li><strong>Sensitive Information:</strong> We strongly advise against uploading images containing sensitive or personal information. By using this tool, you acknowledge that your images will be processed by Google's services.</li>
                    </ul>
                    <footer className="modal-footer">
                        <p>© 2025 Arshad Ali | All rights reserved.</p>
                        <p>No part of this app may be reproduced, distributed, or transmitted in any form without the express written permission of the developer.</p>
                    </footer>
                </div>
            </div>
        </div>
    );
};


const App = () => {
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageUrl, setImageUrl] = useState('');
    const [annotations, setAnnotations] = useState<ImageAnnotation[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
    const [isManualOpen, setIsManualOpen] = useState(false);

    useEffect(() => {
        if (isManualOpen) {
            document.body.classList.add('modal-open');
        } else {
            document.body.classList.remove('modal-open');
        }
        return () => {
            document.body.classList.remove('modal-open');
        };
    }, [isManualOpen]);

    const fileToBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result.split(',')[1]);
            } else {
                reject(new Error('Failed to read file as base64 string.'));
            }
        };
        reader.onerror = error => reject(error);
    });
    
    const handleFileDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (file) {
            handleFile(file);
        }
    }, []);
    
    const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            handleFile(file);
        }
    }, []);
    
    const handleClear = () => {
        setImageFile(null);
        setImageUrl('');
        setAnnotations([]);
        setError('');
        setSelectedAnnotationId(null);
    }

    const handleFile = async (file: File) => {
        if (!file.type.startsWith('image/')) {
            setError('Please upload a valid image file.');
            return;
        }
        handleClear();
        setImageFile(file);
        setImageUrl(URL.createObjectURL(file));
        await generateAnnotations(file);
    }

    const generateAnnotations = async (fileToAnnotate: File) => {
        setIsLoading(true);
        setError('');
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const base64Data = await fileToBase64(fileToAnnotate);
            const imagePart = { inlineData: { mimeType: fileToAnnotate.type, data: base64Data } };
            const prompt = "Analyze this image to identify and locate objects. For each object found, provide a descriptive label and its bounding box. The bounding box should be an array of four numbers representing the normalized coordinates [x_min, y_min, x_max, y_max], where (0,0) is the top-left corner and (1,1) is the bottom-right.";
            
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, { text: prompt }] },
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                label: { type: Type.STRING, description: "A descriptive label for the detected object." },
                                box: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Normalized bounding box [x_min, y_min, x_max, y_max]." }
                            },
                            required: ["label", "box"]
                        }
                    }
                }
            });
            const detectedObjects = JSON.parse(response.text);
            const newAnnotations: ImageAnnotation[] = detectedObjects.map((obj: any, index: number) => ({
                id: `${Date.now()}-${index}`,
                type: 'box',
                label: obj.label,
                box: obj.box,
            }));
            setAnnotations(newAnnotations);
        } catch (err) {
            console.error(err);
            setError('Failed to generate image annotations. The API may not have found any objects or another error occurred.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnnotationChange = (id: string, newLabel: string) => {
        setAnnotations(prevAnnotations => prevAnnotations.map(ann =>
            ann.id === id ? { ...ann, label: newLabel } : ann
        ));
    };

    const deleteAnnotation = (id: string) => {
        setAnnotations(prevAnnotations => prevAnnotations.filter(ann => ann.id !== id));
        setSelectedAnnotationId(prevId => (prevId === id ? null : prevId));
    };
    
    const downloadJson = () => {
        const baseFilename = imageFile ? imageFile.name.split('.').slice(0, -1).join('.') : 'annotations';
        const dataStr = JSON.stringify(annotations, null, 2);
        
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${baseFilename}_annotations.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const ImageAnnotationEditor = () => {
        const containerRef = useRef<HTMLDivElement>(null);
        const imageRef = useRef<HTMLImageElement>(null);
        const canvasRef = useRef<HTMLCanvasElement>(null);
        const isDrawing = useRef(false);
        const startPoint = useRef({ x: 0, y: 0 });
        const currentRect = useRef({ x: 0, y: 0, w: 0, h: 0 });

        const draw = useCallback(() => {
            const canvas = canvasRef.current;
            const image = imageRef.current;
            if (!canvas || !image) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            annotations.forEach(ann => {
                const isSelected = ann.id === selectedAnnotationId;
                const [x_min, y_min, x_max, y_max] = ann.box;
                const rectX = x_min * canvas.width;
                const rectY = y_min * canvas.height;
                const rectW = (x_max - x_min) * canvas.width;
                const rectH = (y_max - y_min) * canvas.height;
                
                ctx.strokeStyle = isSelected ? '#03dac6' : '#f44336';
                ctx.lineWidth = isSelected ? 4 : 2;
                ctx.fillStyle = isSelected ? 'rgba(3, 218, 198, 0.2)' : 'rgba(244, 67, 54, 0.1)';

                ctx.strokeRect(rectX, rectY, rectW, rectH);
                ctx.fillRect(rectX, rectY, rectW, rectH);
            });

            if (isDrawing.current) {
                ctx.strokeStyle = '#03dac6';
                ctx.lineWidth = 2;
                ctx.strokeRect(currentRect.current.x, currentRect.current.y, currentRect.current.w, currentRect.current.h);
            }
        }, [annotations, selectedAnnotationId]);

        useEffect(() => {
            const image = imageRef.current;
            const canvas = canvasRef.current;
            if (!image || !canvas) return;

            const resizeObserver = new ResizeObserver(() => {
                canvas.width = image.clientWidth;
                canvas.height = image.clientHeight;
                draw();
            });

            resizeObserver.observe(image);
            
            const handleLoad = () => {
                canvas.width = image.clientWidth;
                canvas.height = image.clientHeight;
                draw();
            };
            
            image.addEventListener('load', handleLoad);
            if (image.complete) {
                handleLoad();
            }

            return () => {
                resizeObserver.disconnect();
                image.removeEventListener('load', handleLoad);
            }
        }, [draw]);

        useEffect(() => {
            draw();
        }, [draw]);

        const getMousePos = (e: React.MouseEvent) => {
            const canvas = canvasRef.current;
            if (!canvas) return { x: 0, y: 0 };
            const rect = canvas.getBoundingClientRect();
            return {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        };

        const handleMouseDown = (e: React.MouseEvent) => {
            isDrawing.current = true;
            const pos = getMousePos(e);
            startPoint.current = pos;
            currentRect.current = { x: pos.x, y: pos.y, w: 0, h: 0 };
        };

        const handleMouseMove = (e: React.MouseEvent) => {
            if (!isDrawing.current) return;
            const pos = getMousePos(e);
            currentRect.current = {
                x: Math.min(pos.x, startPoint.current.x),
                y: Math.min(pos.y, startPoint.current.y),
                w: Math.abs(pos.x - startPoint.current.x),
                h: Math.abs(pos.y - startPoint.current.y)
            };
            draw();
        };

        const handleMouseUp = () => {
            if (!isDrawing.current) return;
            isDrawing.current = false;
            
            const canvas = canvasRef.current;
            if (!canvas || currentRect.current.w < 5 || currentRect.current.h < 5) {
                draw();
                return;
            }

            const x_min = currentRect.current.x / canvas.width;
            const y_min = currentRect.current.y / canvas.height;
            const x_max = (currentRect.current.x + currentRect.current.w) / canvas.width;
            const y_max = (currentRect.current.y + currentRect.current.h) / canvas.height;

            const newAnnotation: ImageAnnotation = {
                id: `${Date.now()}`,
                type: 'box',
                label: 'New Object',
                box: [x_min, y_min, x_max, y_max]
            };
            setAnnotations(prev => [...prev, newAnnotation]);
        };

        return (
            <div ref={containerRef} className="image-annotator-container" onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
                <img ref={imageRef} src={imageUrl} alt="Annotation subject" />
                <canvas ref={canvasRef} />
            </div>
        );
    };


    return (
        <div id="app-container">
            <header>
                <h1>Image Annotator</h1>
                <button className="manual-btn" onClick={() => setIsManualOpen(true)} aria-label="Open user manual">User Manual</button>
            </header>
            <main>
                <div className="media-panel">
                    {!imageUrl ? (
                        <div 
                            className="drop-zone-wrapper"
                            onDrop={handleFileDrop}
                            onDragOver={(e) => e.preventDefault()}
                        >
                            <div 
                                className="drop-zone"
                                onClick={() => document.getElementById('file-input')?.click()}
                            >
                                <p>Drop your image here or click to select</p>
                                <input type="file" id="file-input" accept="image/*" onChange={handleFileSelect} hidden />
                            </div>
                        </div>
                    ) : (
                        <ImageAnnotationEditor />
                    )}
                </div>
                <div className="annotations-panel">
                    {isLoading && <div className="loading-overlay">
                        <div className="spinner"></div>
                        <p>Detecting objects...</p>
                    </div>}
                    {error && <div className="error-message">{error}</div>}
                    <div className="panel-header">
                        <h2>Annotations</h2>
                        <div className="panel-actions">
                           <button
                                className="action-btn"
                                onClick={downloadJson}
                                disabled={annotations.length === 0}
                                aria-label="Download annotations as JSON"
                                title="Download annotations as JSON"
                            >
                                Download JSON
                            </button>
                            <button className="clear-btn" onClick={handleClear} disabled={!imageUrl} aria-label="Clear image and all annotations" title="Clear image and all annotations">Clear</button>
                        </div>
                    </div>
                    <div className="annotations-list">
                        {annotations.length === 0 && !isLoading && (
                            <div className="placeholder">
                                {imageFile ? 'No objects detected. Draw a box to create an annotation.' : 'Upload an image to begin.'}
                            </div>
                        )}
                        {annotations.map(ann => (
                            <div
                                key={ann.id}
                                className={`annotation-item image-annotation ${selectedAnnotationId === ann.id ? 'selected' : ''}`}
                                onClick={() => setSelectedAnnotationId(ann.id === selectedAnnotationId ? null : ann.id)}
                            >
                                <div className="annotation-details">
                                    <div className="annotation-field">
                                        <label htmlFor={`label-${ann.id}`} className="sr-only">Label for {ann.label}</label>
                                        <input
                                            id={`label-${ann.id}`}
                                            type="text"
                                            value={ann.label}
                                            onChange={(e) => handleAnnotationChange(ann.id, e.target.value)}
                                            aria-label={`Label for object ${ann.label}`}
                                            placeholder="Enter object label"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    </div>
                                </div>
                                <button
                                    className="delete-btn"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        deleteAnnotation(ann.id);
                                    }}
                                    aria-label={`Delete annotation ${ann.label}`}
                                >
                                    {'×'}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </main>
            {isManualOpen && <UserManualModal onClose={() => setIsManualOpen(false)} />}
        </div>
    );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}