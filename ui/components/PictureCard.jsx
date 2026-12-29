import { cx, Dialog, useMotionAllowed } from '@haruhimemoe/ui';
import { useLayoutEffect, useRef, useState } from 'react';
import { closePicture, useStore } from '../store.js';
import { PlayerIcon } from './PlayerIcon.jsx';

const TILT = 16; // graus, no canto do cartão

function Card3D({ picture }) {
  const { small, large, wide, title, subtitle, from } = picture;
  const [loaded, setLoaded] = useState(false);
  const flight = useRef(null);
  const card = useRef(null);
  const motion = useMotionAllowed();

  // O cartão sai da capa clicada e gira até o meio da tela.
  useLayoutEffect(() => {
    if (!motion) return;
    const box = flight.current.getBoundingClientRect();
    const x = from.left + from.width / 2 - (box.left + box.width / 2);
    const y = from.top + from.height / 2 - (box.top + box.height / 2);
    flight.current.animate([
      { transform: `translate(${x}px, ${y}px) scale(${from.width / box.width}) rotateY(-70deg)`, opacity: 0.3 },
      { opacity: 1, offset: 0.4 },
      { transform: 'none', opacity: 1 },
    ], { duration: 480, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }, [from, motion]);

  // Quem recebe o mouse é a moldura, que fica parada: assim a borda inclinada não treme.
  const tilt = (event) => {
    if (!motion) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const { style, dataset } = card.current;
    dataset.held = '';
    style.transform = `rotateX(${(0.5 - y) * 2 * TILT}deg) rotateY(${(x - 0.5) * 2 * TILT}deg) scale(1.03)`;
    style.setProperty('--light', `${x * 100}% ${y * 100}%`);
  };
  const rest = () => {
    delete card.current.dataset.held;
    card.current.style.transform = '';
  };

  return (
    <div ref={flight} className={cx('card3d-stage m-auto', wide ? 'w-[min(92vw,46rem,110dvh)]' : 'w-[min(88vw,28rem,62dvh)]')} onPointerMove={tilt} onPointerLeave={rest} onPointerUp={(e) => e.pointerType !== 'mouse' && rest()}>
      <div ref={card} className="card3d">
        <div aria-hidden="true" className="card3d-light absolute inset-0 overflow-hidden rounded-[inherit] bg-b6">
          <img src={small} alt="" className="size-full scale-150 object-cover opacity-40 blur-2xl" />
        </div>
        <div className={cx('card3d-art card3d-light', wide ? 'aspect-video' : 'aspect-square')}>
          <img src={small} alt="" />
          <img src={large} alt={`Cover of ${title}`} className="transition-opacity duration-200" style={{ opacity: loaded ? 1 : 0 }} onLoad={() => setLoaded(true)} />
        </div>
        <div className="card3d-text">
          <h2 id="capa" className="line-clamp-2 font-extrabold text-2xl text-c1 leading-tight">{title}</h2>
          <p className="mt-1 truncate text-c2">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

export function PictureCard() {
  const picture = useStore('picture');
  const close = useRef(null);
  return (
    <Dialog
      open={picture !== null} onDismiss={closePicture} initialFocus={close} aria-labelledby="capa"
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden open:flex"
    >
      {picture && (
        <>
          <Card3D picture={picture} />
          <button
            ref={close} type="button" aria-label="Close" onClick={closePicture}
            className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-b4 text-c1 transition-colors hover:bg-b3"
          >
            <PlayerIcon name="close" />
          </button>
        </>
      )}
    </Dialog>
  );
}
