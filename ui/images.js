const mapImage = (setId, name) => `https://assets.ppy.sh/beatmaps/${setId}/covers/${name}.jpg`;

export const mapThumb = (song) => mapImage(song.setId, 'list@2x');

// O Spotify guarda a mesma capa em 64, 300 e 640 px, e só um trecho do endereço muda.
const ALBUM = { 300: 'ab67616d00001e02', 640: 'ab67616d0000b273' };
export const albumImage = (url, size) => url.replace('ab67616d00004851', ALBUM[size]);

// O que o cartão 3D mostra: uma imagem que já está na página e a versão grande dela.
export const mapPicture = (song) => ({
  small: mapImage(song.setId, 'card'), large: mapImage(song.setId, 'fullsize'), wide: true, title: song.title, subtitle: song.artist,
});
export const albumPicture = (track) => ({
  small: track.image, large: albumImage(track.image, 640), wide: false, title: track.name, subtitle: track.artists.join(', '),
});
