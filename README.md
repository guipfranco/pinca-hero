# Pinça Hero

Jogo de ritmo no navegador, tocado no ar com a câmera. O vídeo é processado no próprio aparelho, não é gravado nem enviado.

- **Pinças** (`pincas/`): encostar o polegar em cada dedo toca uma nota. É o jogo original.
- **Gestos** (`gestos/`): cada troca de gesto toca uma nota, entre punho, apontar, dois dedos e mão aberta. Tem quatro níveis; no Expert, toda nota da melodia é um gesto.
- **Protótipos** ([`prototipos/`](prototipos/LEIA-ME.md)): experimentos com outros jeitos de tocar.

- Jogar: https://guipfranco.github.io/pinca-hero/
- Local: `node servidor.mjs` e http://localhost:5178. Nos dois jogos, `?teclado` joga com A S D F e `?auto` joga sozinho (ex.: `/gestos/?auto`)
- Testes: `node pincas/teste.mjs` e `node gestos/teste.mjs`

Música: "Na Gruta do Rei da Montanha", de Edvard Grieg (1875), em domínio público, em arranjo chiptune gerado pelo código. Rastreamento de mão: MediaPipe (Apache 2.0, licença em `vendor/`).
