import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seedIfEmpty } from './db';
import { startAutoSync } from './sync/folderSync';
import './index.css';

// Xin trình duyệt giữ dữ liệu lâu dài (không tự xoá khi thiếu dung lượng)
navigator.storage?.persist?.();

seedIfEmpty().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  startAutoSync();
});
