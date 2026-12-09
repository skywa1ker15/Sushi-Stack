// UI colour themes, expressed as Material 3 colour roles (CSS custom properties).
// `need` is the number of stars that unlocks the theme.
const role = (primary, onPrimary, pc, onPc, sc, onSc, tertiary, tc, onTc, surface, c, ch, chh, on, onVar, outline, outlineVar) => ({
  primary, 'on-primary': onPrimary, 'primary-container': pc, 'on-primary-container': onPc,
  'secondary-container': sc, 'on-secondary-container': onSc,
  tertiary, 'tertiary-container': tc, 'on-tertiary-container': onTc,
  surface, 'surface-container': c, 'surface-container-high': ch, 'surface-container-highest': chh,
  'on-surface': on, 'on-surface-variant': onVar, outline, 'outline-variant': outlineVar,
});

export const THEMES = [
  { id: 'peach', desc: 'Warm and sweet', name: 'Peach', need: 0, c: role('#a03f2c', '#ffffff', '#ffdad2', '#410500', '#ffdcc4', '#2e1500', '#7a5900', '#ffdf9b', '#261a00', '#fff8f5', '#fcebe5', '#f7e4dd', '#f1ddd6', '#231917', '#534340', '#85736f', '#d8c2bc') },
  { id: 'matcha', desc: 'Fresh green tea', name: 'Matcha', need: 5, c: role('#3c6a32', '#ffffff', '#bcf0ac', '#002203', '#d8e8cb', '#121f0e', '#386568', '#bcebee', '#002022', '#f8fbf0', '#ecf0e4', '#e6eadf', '#e0e4d9', '#191d16', '#42493f', '#72796e', '#c2c9bb') },
  { id: 'sakura', desc: 'Cherry blossom pink', name: 'Sakura', need: 15, c: role('#984062', '#ffffff', '#ffd9e3', '#3e001e', '#ffd9e2', '#2b151c', '#80543a', '#ffdbca', '#311302', '#fff8f8', '#fbeaee', '#f5e4e8', '#efdee2', '#22191c', '#514347', '#837377', '#d5c2c6') },
  { id: 'ramune', desc: 'Cool soda blue', name: 'Ramune', need: 30, c: role('#00668a', '#ffffff', '#c4e7ff', '#001e2c', '#d2e5f4', '#0b1d28', '#5f5a7d', '#e5deff', '#1c1736', '#f6fafe', '#e9eff5', '#e3e9ef', '#dde3e9', '#171c20', '#40484d', '#70787e', '#c0c7ce') },
  { id: 'midnight', desc: 'Dark, for night owls', name: 'Midnight', need: 50, dark: true, c: role('#ffb4a3', '#601405', '#7f2b19', '#ffdad2', '#5c4037', '#ffdad1', '#edc148', '#5c4300', '#ffdf9b', '#1a110f', '#271d1b', '#322825', '#3d3230', '#f1dfda', '#d8c2bc', '#a08c87', '#534340') },
];

export const DYNAMIC = { id: 'dynamic', name: 'Material You', desc: 'Your wallpaper colours', need: 0 };

export function applyTheme(c, dark) {
  const root = document.documentElement;
  for (const k of Object.keys(c)) if (typeof c[k] === 'string') root.style.setProperty(`--${k}`, c[k]);
  root.classList.toggle('dark', !!dark);
}
