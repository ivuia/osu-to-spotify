// A playlist que está sendo montada. Fica guardada na aba para não se perder na ida ao login do Spotify.
export const NEW_PLAYLIST = { name: 'My osu! maps', description: 'Songs from my osu! maps', isPublic: false, target: '', cover: null };

const read = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* sem espaço: só não sobrevive ao recarregar */ }
};

export const readDraft = () => ({ ...NEW_PLAYLIST, ...read('rascunho') });
export const writeDraft = (draft) => write('rascunho', draft);

// A janela de personalizar, para reabrir na volta do login.
export const leaveForm = (form) => write('retomar', form);
export const readForm = () => read('retomar');
export const forgetForm = () => sessionStorage.removeItem('retomar');
