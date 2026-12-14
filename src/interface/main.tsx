import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProtecaoErro } from './componentes';
import './estilos.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProtecaoErro aoVoltar={() => location.reload()}>
      <App />
    </ProtecaoErro>
  </StrictMode>,
);
