
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { generateImageFromText, generateContentWithTool, editImage } from './services/geminiService';
import { Content, Part } from '@google/genai';

// Message data structure
interface ChatMessage {
  id: number;
  role: 'user' | 'model';
  type: 'text' | 'image' | 'loading' | 'error';
  content: string; 
  imageUrl?: string; // For user messages with images
}

type AspectRatio = '1:1' | '9:16' | '16:9';
type ChatModel = 'gemini-2.5-flash' | 'gemini-2.5-pro' | 'gemini-flash-lite-latest';

// --- Icon Components ---
const ArrowUpIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 5V19M12 5L6 11M12 5L18 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);
const MoonIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>);
const SunIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>);
const PaperclipIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>);
const XIcon = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className ?? "h-6 w-6"}><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>);
const PencilIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>);
const DropdownArrowIcon = () => (<svg className="fill-current h-4 w-4 transition-transform" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>);
const CheckIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>);
const DownloadIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>);
const MenuIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>);


// --- Helper Functions ---
const dataUrlToGeminiPart = (dataUrl: string): Part => {
    const [meta, base64Data] = dataUrl.split(',');
    const mimeType = meta.split(':')[1].split(';')[0];
    return { inlineData: { mimeType, data: base64Data } };
};

const handleDownloadImage = (imageUrl: string, filename = 'generated-image.jpg') => {
  const link = document.createElement('a');
  link.href = imageUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};


// --- UI Components ---
const Header: React.FC<{ 
    isDarkMode: boolean; 
    toggleTheme: () => void;
    chatModel: ChatModel;
    setChatModel: (model: ChatModel) => void;
}> = ({ isDarkMode, toggleTheme, chatModel, setChatModel }) => {
    const [isModelSelectorOpen, setIsModelSelectorOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const modelSelectorRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);


    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (modelSelectorRef.current && !modelSelectorRef.current.contains(event.target as Node)) {
                setIsModelSelectorOpen(false);
            }
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const modelDisplayNames: Record<ChatModel, string> = {
        'gemini-flash-lite-latest': 'Flash Lite',
        'gemini-2.5-flash': 'Flash',
        'gemini-2.5-pro': 'Pro',
    };

    return (
        <header className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-800 shrink-0">
            <div className="flex items-center gap-3">
                 <div ref={menuRef} className="relative">
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                        aria-label="เมนู"
                        aria-haspopup="true"
                        aria-expanded={isMenuOpen}
                    >
                        <MenuIcon />
                    </button>
                    {isMenuOpen && (
                        <ul className="absolute left-0 mt-2 w-48 bg-white dark:bg-gray-900 rounded-lg shadow-lg overflow-hidden border border-gray-200 dark:border-gray-800 z-10">
                            <li>
                                <button
                                    type="button"
                                    onClick={() => {
                                        // Placeholder for future functionality
                                        setIsMenuOpen(false);
                                    }}
                                    className="w-full text-left px-3 py-2 text-sm text-black dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                    <span>หน้าปก Youtube</span>
                                </button>
                            </li>
                        </ul>
                    )}
                </div>
                <h1 className="text-lg font-semibold text-black dark:text-white">พูดคุยเเละสร้างรูปกับ OUM!</h1>
            </div>

            <div className="flex items-center gap-2">
                <div ref={modelSelectorRef} className="relative">
                    <button
                        onClick={() => setIsModelSelectorOpen(!isModelSelectorOpen)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                        aria-label="เลือกโมเดล"
                        aria-haspopup="true"
                        aria-expanded={isModelSelectorOpen}
                    >
                        <span>{modelDisplayNames[chatModel]}</span>
                        <div className={`transition-transform ${isModelSelectorOpen ? 'rotate-180' : ''}`}>
                            <DropdownArrowIcon />
                        </div>
                    </button>
                    {isModelSelectorOpen && (
                        <ul className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-900 rounded-lg shadow-lg overflow-hidden border border-gray-200 dark:border-gray-800 z-10">
                            {(['gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-pro'] as const).map(model => (
                                <li key={model}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setChatModel(model);
                                            setIsModelSelectorOpen(false);
                                        }}
                                        className="w-full text-left px-3 py-2 text-sm text-black dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-between"
                                    >
                                        <span>Gemini {modelDisplayNames[model]}</span>
                                        {chatModel === model && <CheckIcon />}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <button
                    onClick={toggleTheme}
                    className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    aria-label="สลับธีม"
                >
                    {isDarkMode ? <SunIcon /> : <MoonIcon />}
                </button>
            </div>
        </header>
    );
};


const WelcomeScreen: React.FC = () => (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
        <div className="w-16 h-16 mb-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full"></div>
        <h2 className="text-3xl font-bold text-black dark:text-white mb-2">สวัสดีครับ ผมอุ้มครับ !</h2>
        <p className="text-gray-600 dark:text-gray-400 max-w-md">
            เพียงบอกไอเดียของคุณมา "ผมอุ้ม" สามารถสร้างภาพหรือจะพูดคุยกับคุณก็ได้ ถามตอบข้อสงสัยต่างๆ ก็ได้เช่นกัน
        </p>
    </div>
);

const MessageBubble: React.FC<{ msg: ChatMessage; onImageClick: (url: string) => void; }> = ({ msg, onImageClick }) => (
    <div className={`flex flex-col max-w-[80%] md:max-w-[70%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
        {msg.type === 'text' && (
            <div>
                <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
        )}
        {msg.type === 'image' && msg.imageUrl && (
            <div className="relative max-w-sm group">
                 <button onClick={() => onImageClick(msg.imageUrl)} className="block w-full cursor-zoom-in">
                    <img src={msg.imageUrl} alt={msg.content || "Generated image"} className="rounded-md object-contain" />
                </button>
                {msg.role === 'model' && (
                    <button
                        onClick={(e) => { e.stopPropagation(); handleDownloadImage(msg.imageUrl!); }}
                        className="absolute top-2 right-2 p-2 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100"
                        aria-label="Download image"
                    >
                        <DownloadIcon />
                    </button>
                )}
                {msg.content && <p className={`text-sm mt-1 text-gray-500 dark:text-gray-400`}>{msg.content}</p>}
            </div>
        )}
        {msg.type === 'loading' && (
            <div className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-gray-900 text-gray-700 dark:text-gray-400">
                <p>{msg.content}</p>
            </div>
        )}
        {msg.type === 'error' && (
            <div className="px-4 py-2 rounded-lg bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-400">
                <p>{msg.content}</p>
            </div>
        )}
    </div>
);


const App: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: 'model', type: 'text', content: 'สวัสดีครับ! "ผมอุ้มครับ" บอกไอเดียของคุณมาได้เลย ผมสามารถสร้างภาพหรือจะพูดคุยกับคุณก็ได้' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [isAspectRatioOpen, setIsAspectRatioOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [chatModel, setChatModel] = useState<ChatModel>('gemini-flash-lite-latest');
  
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const aspectRatioRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);
  
  // Theme toggling
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
        root.classList.add('dark');
    } else {
        root.classList.remove('dark');
    }
  }, [isDarkMode]);
  
  // Set initial theme
  useEffect(() => {
    const root = document.documentElement;
    // Set dark mode by default if no theme is set
    if (!root.classList.contains('dark') && !root.classList.contains('light')) {
        root.classList.add('dark');
    }
    setIsDarkMode(root.classList.contains('dark'));
  }, []);


  // Click outside handler for aspect ratio dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (aspectRatioRef.current && !aspectRatioRef.current.contains(event.target as Node)) {
            setIsAspectRatioOpen(false);
        }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
        document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Auto-resize textarea
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [input]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPreviewImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = event.clipboardData?.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => setPreviewImage(reader.result as string);
      reader.readAsDataURL(file);
      event.preventDefault();
    }
  };

  const handleEditMessage = (messageId: number) => {
    const messageToEdit = messages.find(m => m.id === messageId);
    if (messageToEdit) {
      setInput(messageToEdit.content);
      setPreviewImage(messageToEdit.imageUrl ?? null);
      setMessages(prevMessages => prevMessages.filter(m => m.id !== messageId));
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || (!input.trim() && !previewImage)) return;

    setIsLoading(true);

    const userMessageContent = input.trim();
    const nextId = (messages[messages.length - 1]?.id ?? 0) + 1;
    const userMessage: ChatMessage = {
      id: nextId,
      role: 'user',
      type: previewImage ? 'image' : 'text',
      content: userMessageContent,
      imageUrl: previewImage ?? undefined,
    };
    
    setMessages(prev => [...prev, userMessage]);
    
    const loadingMessageText = previewImage 
        ? 'อุ้ม กำลังวิเคราะห์รูปและข้อความ...' 
        : 'อุ้ม กำลังคิด...';
    const loadingMessageId = nextId + 1;
    setMessages(prev => [...prev, { id: loadingMessageId, role: 'model', type: 'loading', content: loadingMessageText }]);

    setInput('');
    setPreviewImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    try {
      // Build history for the API call
      const history: Content[] = messages
        .filter(m => m.type !== 'loading' && m.type !== 'error')
        .map(msg => {
          const parts: Part[] = [{ text: msg.content }];
          if (msg.role === 'user' && msg.imageUrl) {
            parts.push(dataUrlToGeminiPart(msg.imageUrl));
          }
          return { role: msg.role, parts };
        });

      // Add the current user message to history
      const userParts: Part[] = [{ text: userMessageContent }];
      let uploadedImagePart: Part | null = null;
      if (previewImage) {
        uploadedImagePart = dataUrlToGeminiPart(previewImage);
        userParts.push(uploadedImagePart);
      }
      history.push({ role: 'user', parts: userParts });
      
      const response = await generateContentWithTool(history, chatModel);
      let modelResponse: ChatMessage | null = null;

      // Check for function calls first (e.g., generateImage, editImage)
      if (response.functionCalls && response.functionCalls.length > 0) {
        const functionCall = response.functionCalls[0];
        
        if (functionCall.name === 'generateImage' && functionCall.args.prompt) {
          setMessages(prev => prev.map(msg => msg.id === loadingMessageId ? { ...msg, content: 'อุ้ม กำลังสร้างรูปภาพให้ครับ...' } : msg));
          const imageBase64 = await generateImageFromText(functionCall.args.prompt as string, aspectRatio);
          if (imageBase64) {
            modelResponse = {
              id: loadingMessageId,
              role: 'model',
              type: 'image',
              content: `นี่คือภาพสำหรับ: "${functionCall.args.prompt}"`,
              imageUrl: `data:image/jpeg;base64,${imageBase64}`,
            };
          } else {
            throw new Error('การสร้างรูปภาพล้มเหลว');
          }
        } else if (functionCall.name === 'editImage' && functionCall.args.prompt && uploadedImagePart) {
           setMessages(prev => prev.map(msg => msg.id === loadingMessageId ? { ...msg, content: 'อุ้ม กำลังแก้ไขรูปภาพให้ครับ...' } : msg));
           const imageBase64 = await editImage(functionCall.args.prompt as string, uploadedImagePart);
           if (imageBase64) {
             modelResponse = {
               id: loadingMessageId,
               role: 'model',
               type: 'image',
               content: `นี่คือภาพที่แก้ไขแล้วสำหรับ: "${functionCall.args.prompt}"`,
               imageUrl: `data:image/jpeg;base64,${imageBase64}`,
             };
           } else {
             throw new Error('การแก้ไขรูปภาพล้มเหลว');
           }
        }
      } 
      
      // If no function call, process text response (image understanding)
      if (!modelResponse) {
        const text = response.text;
        if (text) {
          modelResponse = { id: loadingMessageId, role: 'model', type: 'text', content: text };
        } else {
          throw new Error('ไม่ได้รับการตอบกลับที่เป็นข้อความ');
        }
      }

      setMessages(prev => prev.map(msg => msg.id === loadingMessageId ? modelResponse! : msg));

    } catch (error) {
      console.error(error);
      const errorMessage: ChatMessage = {
        id: loadingMessageId,
        role: 'model',
        type: 'error',
        content: 'ขออภัยครับ เกิดข้อผิดพลาดบางอย่าง โปรดลองอีกครั้ง',
      };
      setMessages(prev => prev.map(msg => msg.id === loadingMessageId ? errorMessage : msg));
    } finally {
      setIsLoading(false);
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
  };
  
  const lastUserMessage = messages.slice().reverse().find(m => m.role === 'user');

  return (
    <div className="flex flex-col h-screen font-sans bg-white text-black dark:bg-black dark:text-white">
        <Header 
            isDarkMode={isDarkMode} 
            toggleTheme={() => setIsDarkMode(!isDarkMode)}
            chatModel={chatModel}
            setChatModel={setChatModel}
        />
        
        <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 md:p-6 no-scrollbar">
            <div className="max-w-3xl mx-auto">
                {messages.length === 1 && <WelcomeScreen />}
                {messages.map((msg) => (
                    <div key={msg.id} className={`flex w-full items-start gap-3 my-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {/* AI message structure */}
                        {msg.role === 'model' && (
                            <>
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 shrink-0"></div>
                                <MessageBubble msg={msg} onImageClick={setLightboxImage} />
                            </>
                        )}

                        {/* User message structure */}
                        {msg.role === 'user' && (
                            <>
                                <MessageBubble msg={msg} onImageClick={setLightboxImage} />

                                {lastUserMessage?.id === msg.id && !isLoading && (
                                    <div className="self-center transition-opacity">
                                        <button 
                                            onClick={() => handleEditMessage(msg.id)}
                                            className="p-1 text-gray-500 hover:text-black dark:text-gray-400 dark:hover:text-white"
                                            aria-label="แก้ไขข้อความ"
                                        >
                                            <PencilIcon />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                ))}
            </div>
        </main>

        <footer className="p-4 md:p-6 border-t border-gray-200 dark:border-gray-800">
            <div className="max-w-3xl mx-auto">
                <form onSubmit={handleSubmit} className="relative">
                    <div className="flex items-center p-2 pl-4 rounded-full bg-gray-100 dark:bg-gray-900 border border-transparent focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/50">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="shrink-0 text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                            aria-label="แนบไฟล์"
                        >
                            <PaperclipIcon />
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            className="hidden"
                            accept="image/*"
                        />
                        
                        <div ref={aspectRatioRef} className="relative mx-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsAspectRatioOpen(!isAspectRatioOpen)}
                                className="flex items-center gap-1 cursor-pointer outline-none text-sm text-gray-500 dark:text-gray-400"
                                aria-label="เลือกขนาดภาพ"
                                aria-haspopup="true"
                                aria-expanded={isAspectRatioOpen}
                            >
                                <span>{aspectRatio}</span>
                                <div className={`${isAspectRatioOpen ? 'rotate-180' : ''}`}>
                                  <DropdownArrowIcon />
                                </div>
                            </button>
                            {isAspectRatioOpen && (
                                <ul className="absolute bottom-full mb-2 w-28 bg-white dark:bg-gray-900 rounded-lg shadow-lg overflow-hidden border border-gray-200 dark:border-gray-800">
                                    {(['1:1', '9:16', '16:9'] as const).map(ratio => (
                                        <li key={ratio}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAspectRatio(ratio);
                                                    setIsAspectRatioOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2 text-sm text-black dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-between"
                                            >
                                                <span>{ratio}</span>
                                                {aspectRatio === ratio && <CheckIcon />}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="w-px h-6 bg-gray-200 dark:bg-gray-700 shrink-0"></div>

                        <textarea
                            ref={textareaRef}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onPaste={handlePaste}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSubmit(e);
                                }
                            }}
                            placeholder="อยากได้หยัง พิมพ์มาโล้ด"
                            className="flex-1 bg-transparent resize-none outline-none placeholder-gray-500 dark:placeholder-gray-400 text-black dark:text-white max-h-48 pl-3"
                            rows={1}
                        />

                        <button
                            type="submit"
                            disabled={isLoading || (!input.trim() && !previewImage)}
                            className="ml-3 p-2 rounded-full bg-blue-600 text-white disabled:bg-gray-300 dark:disabled:bg-gray-800 disabled:cursor-not-allowed hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-black transition-all"
                            aria-label="ส่งข้อความ"
                        >
                            <ArrowUpIcon />
                        </button>
                    </div>
                     {previewImage && (
                        <div className="absolute bottom-full left-0 mb-2 p-2 bg-white dark:bg-gray-900 rounded-lg shadow-lg border border-gray-200 dark:border-gray-800">
                            <img src={previewImage} alt="Preview" className="h-20 w-20 object-cover rounded" />
                            <button
                                type="button"
                                onClick={() => {
                                  setPreviewImage(null);
                                  if(fileInputRef.current) fileInputRef.current.value = '';
                                }}
                                className="absolute top-0 right-0 -mt-2 -mr-2 p-1 bg-black/60 hover:bg-black/80 text-white rounded-full"
                                aria-label="ลบรูปภาพพรีวิว"
                            >
                                <XIcon className="h-4 w-4" />
                            </button>
                        </div>
                    )}
                </form>
            </div>
        </footer>

        {lightboxImage && (
            <div 
                className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 transition-opacity animate-fade-in"
                onClick={() => setLightboxImage(null)}
            >
                <img 
                    src={lightboxImage} 
                    alt="Enlarged view" 
                    className="max-h-[90vh] max-w-[90vw] object-contain"
                    onClick={(e) => e.stopPropagation()} // Prevent closing when clicking the image itself
                />
                <button 
                    onClick={() => setLightboxImage(null)}
                    className="absolute top-4 right-4 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full"
                    aria-label="Close image viewer"
                >
                    <XIcon />
                </button>
            </div>
        )}
    </div>
  );
};

export default App;
