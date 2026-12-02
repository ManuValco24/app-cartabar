export const ALLERGENS = [
  { code: 'gluten', label: 'Gluten', icon: '🌾' },
  { code: 'crustaceos', label: 'Crustáceos', icon: '🦐' },
  { code: 'huevos', label: 'Huevos', icon: '🥚' },
  { code: 'pescado', label: 'Pescado', icon: '🐟' },
  { code: 'cacahuetes', label: 'Cacahuetes', icon: '🥜' },
  { code: 'soja', label: 'Soja', icon: '🫘' },
  { code: 'lacteos', label: 'Lácteos', icon: '🥛' },
  { code: 'frutos-secos', label: 'Frutos de cáscara', icon: '🌰' },
  { code: 'apio', label: 'Apio', icon: '🥬' },
  { code: 'mostaza', label: 'Mostaza', icon: '🟡' },
  { code: 'sesamo', label: 'Sésamo', icon: '⚪' },
  { code: 'sulfitos', label: 'Sulfitos', icon: '🍷' },
  { code: 'altramuces', label: 'Altramuces', icon: '🌼' },
  { code: 'moluscos', label: 'Moluscos', icon: '🐚' },
] as const;

export const allergenList = (csv: string) =>
  csv
    .split(',')
    .map((c) => ALLERGENS.find((a) => a.code === c.trim()))
    .filter((a): a is (typeof ALLERGENS)[number] => !!a);
