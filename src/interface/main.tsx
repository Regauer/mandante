import { Dicas } from './dicas';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProtecaoErro } from './componentes';
import { aplicarPrefs } from './preferencias';
import './estilos.css';

aplicarPrefs();

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProtecaoErro aoVoltar={() => location.reload()}>
      <>
        <App />
        <Dicas />
      </>
    </ProtecaoErro>
  </StrictMode>,
);
