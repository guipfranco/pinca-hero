# Pinça Hero

Jogo de ritmo no navegador: a câmera acompanha a sua mão, e encostar o polegar em cada dedo toca uma nota. O vídeo é processado no próprio aparelho, não é gravado nem enviado.

- Jogar: https://guipfranco.github.io/pinca-hero/
- Local: `node servidor.mjs` e http://localhost:5178 (`?teclado` joga com A S D F; `?auto` joga sozinho)
- Teste: `node teste.mjs`
- Protótipos (versão original, duas mãos, áreas e toque): [`prototipos/`](prototipos/LEIA-ME.md)

Música: "Na Gruta do Rei da Montanha", de Edvard Grieg (1875), em domínio público, em arranjo chiptune gerado pelo código. Rastreamento de mão: MediaPipe (Apache 2.0, licença em `vendor/`).
