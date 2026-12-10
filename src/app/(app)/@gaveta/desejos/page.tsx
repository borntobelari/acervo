/**
 * Sala sem gaveta. Na navegação pelo app, um slot sem rota correspondente continua
 * mostrando o que tinha; casar a sala aqui com `null` faz a ficha fechar ao trocar de sala.
 * (Sem catch-all: um [...resto] na raiz também casaria /entrar, que é de outro layout.)
 */
export default function SemGaveta() {
  return null;
}
