# Pinça Hero: protótipos

Experimentos que vieram antes do jogo ou testam outros jeitos de tocar. O jogo de verdade é o da raiz do repo.

Na raiz, rode `node servidor.mjs` e abra:

- Protótipo 1, pinças (origem do jogo): http://localhost:5178/prototipos/index.html (`?teclado` joga com A S D F)
- Protótipo 2, duas mãos em movimento: http://localhost:5178/prototipos/maos.html
- Com o Grieg, áreas grandes e cabeça: http://localhost:5178/prototipos/areas.html
- Com o Grieg, uma mão toca na outra, com microfone: http://localhost:5178/prototipos/toque.html

`?auto` joga sozinho em todos. O vídeo não sai do navegador nem é gravado; ao fim de cada partida, só os números vão para `prototipos/resultados/`, que fica fora do git.

Testes da lógica, nesta pasta: `node teste.mjs`, `node maos-teste.mjs` e `node novos-teste.mjs`.
