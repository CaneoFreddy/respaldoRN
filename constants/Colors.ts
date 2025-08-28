const tintColorLight = '#2f95dc';
const tintColorDark = '#fff';

export default {
  light: {
    text: '#000',
    background: '#fff',
    tint: tintColorLight,
    tabIconDefault: '#ccc',
    tabIconSelected: tintColorLight,
    // 🚨 Aquí agregas el nuevo color
    verde: '#4CAF50',
  },
  dark: {
    text: '#fff',
    background: '#000',
    tint: tintColorDark,
    tabIconDefault: '#ccc',
    tabIconSelected: tintColorDark,
    // 🚨 Y también aquí, para que funcione en ambos temas
    verde: '#0b9112ff', // Un tono de verde un poco más claro para el tema oscuro
  },
};