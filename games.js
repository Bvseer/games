// Every game of the common bot: the menu page and the bot both read this list.
//   tag  — the kind of game, in a word or two (shown on its poster in the menu); hot — the menu gives it the big poster; fresh — the menu marks it as new
//   path — the game is played on this site, at this path
//   bot  — the game still lives with its own bot: the menu opens that bot's game (app — the short name of its Mini App, if it
//          has one). Once a game learns to let the common bot's players in, it gets `url` here instead and `bot` goes away.
export const GAMES = [
  { id: 'glubina', tag: 'общий океан', name: 'Глубина', emoji: '🦈', hue: 196, about: 'Общий океан: расти до гиганта или лови игроков с лодки', path: '/glubina/' },
  { id: 'mahach', tag: '1 на 1', hot: true, name: 'Maydon', emoji: '🥊', hue: 4, about: 'Файтинг один на один: бей, блокируй, добивай', path: '/mahach/' },
  { id: 'siyoh', tag: 'головоломка', fresh: true, name: 'Siyoh', emoji: '🖋️', hue: 228, about: 'Проведи шар к лунке — чернил в обрез', path: '/siyoh/' },
  { id: 'koprik', tag: 'головоломка', fresh: true, name: "Ko'prik", emoji: '🌉', hue: 205, about: 'Построй мост для поезда и уложись в смету', path: '/koprik/' },
  { id: 'perdezh', tag: 'кооператив', name: 'Пердёж-балдёж', emoji: '💨', hue: 96, about: 'Сплав по реке на одном плоту', bot: 'PerdezhBaldezhBot' },
  { id: 'snakes', tag: 'арена', name: 'Неон Змейки', emoji: '🐍', hue: 300, about: 'Арена светящихся змей', bot: 'NeonSnakesGameBot' },
  { id: 'drift', tag: 'гонки', name: 'Turbo Drift', emoji: '🏎️', hue: 18, about: 'Гонки с дрифтом и комнаты с друзьями', bot: 'TurboDriftBot', app: 'play' },
  { id: 'zalp', tag: 'дуэль', name: 'Залп', emoji: '💥', hue: 46, about: 'Артиллерийская дуэль танков', bot: 'tankDuelBot' },
  { id: 'sosed', tag: 'вдвоём', name: 'Пакостники', emoji: '🏠', hue: 262, about: 'Вдвоём пакостите соседу', bot: 'annoyNeighborBot' },
];
// the link that opens a game: inside the common bot `hub`, or in the game's old bot
export const linkOf = (g, hub, rest) => g.bot ? 'https://t.me/' + g.bot + (g.app ? '/' + g.app : '') + '?startapp' + (rest ? '=' + rest : '') : 'https://t.me/' + hub + '?startapp=' + g.id + (rest ? '-' + rest : '');
