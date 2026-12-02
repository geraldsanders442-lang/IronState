// Ajustes aplicados aos dados de origem ao carregar: população de ~2019 levada a 2030 e capitais em português.
const GROWTH = e => {
  const pc = (e.gdp || 0) * 1e6 / Math.max(1, e.pop || 1);
  return pc < 1500 ? 1.29 : pc < 4500 ? 1.17 : pc < 13000 ? 1.08 : 1.025;
};

const CAPITALS = {
  Moscow: 'Moscou', Beijing: 'Pequim', London: 'Londres', Berlin: 'Berlim', Warsaw: 'Varsóvia', Athens: 'Atenas', Rome: 'Roma', Vienna: 'Viena', Prague: 'Praga', Budapest: 'Budapeste', Bucharest: 'Bucareste',
  Brussels: 'Bruxelas', 'København': 'Copenhague', Copenhagen: 'Copenhague', Stockholm: 'Estocolmo', Helsinki: 'Helsinque', Lisbon: 'Lisboa', Madrid: 'Madri', Dublin: 'Dublin', Bern: 'Berna', Amsterdam: 'Amsterdã',
  Kyiv: 'Kiev', Minsk: 'Minsk', Tallinn: 'Tallinn', Riga: 'Riga', Vilnius: 'Vilnius', Belgrade: 'Belgrado', Sofia: 'Sófia', Skopje: 'Skopje', Tirana: 'Tirana', Zagreb: 'Zagreb', Ljubljana: 'Liubliana', Chisinau: 'Chisinau',
  Ankara: 'Ancara', Nicosia: 'Nicósia', Tbilisi: 'Tbilisi', Yerevan: 'Erevan', Baku: 'Baku', Damascus: 'Damasco', Beirut: 'Beirute', Jerusalem: 'Jerusalém', Amman: 'Amã', Baghdad: 'Bagdá', Tehran: 'Teerã', Riyadh: 'Riad',
  Muscat: 'Mascate', 'Abu Dhabi': 'Abu Dhabi', Cairo: 'Cairo', Tripoli: 'Trípoli', Tunis: 'Túnis', Algiers: 'Argel', Rabat: 'Rabat', Khartoum: 'Cartum', 'Addis Ababa': 'Adis Abeba', Mogadishu: 'Mogadíscio', Nairobi: 'Nairóbi',
  'New Delhi': 'Nova Délhi', Islamabad: 'Islamabad', Kabul: 'Cabul', Tashkent: 'Tashkent', Bishkek: 'Bishkek', Dushanbe: 'Duchambe', 'Nur-Sultan': 'Astana', Ulaanbaatar: 'Ulan Bator', Pyongyang: 'Pyongyang', Seoul: 'Seul',
  Tokyo: 'Tóquio', Hanoi: 'Hanói', 'Phnom Penh': 'Phnom Penh', Vientiane: 'Vientiane', Bangkok: 'Bangcoc', 'Kuala Lumpur': 'Kuala Lumpur', Jakarta: 'Jacarta', Manila: 'Manila', Thimphu: 'Thimphu',
  'Mexico City': 'Cidade do México', Havana: 'Havana', 'Washington, D.C.': 'Washington', Ottawa: 'Ottawa', Santiago: 'Santiago', 'Buenos Aires': 'Buenos Aires', Montevideo: 'Montevidéu', 'Asunción': 'Assunção',
  'Bogotá': 'Bogotá', Quito: 'Quito', Caracas: 'Caracas', 'San José': 'San José', Managua: 'Manágua', Paramaribo: 'Paramaribo', Paris: 'Paris', Oslo: 'Oslo', 'Reykjavík': 'Reykjavík', Luxembourg: 'Luxemburgo',
};

// Altera os objetos recebidos uma única vez (a marca evita aplicar duas vezes quando os dados são reaproveitados).
export function applyBaseline(reg, provinces) {
  if (!reg || reg.__baseline) return;
  Object.defineProperty(reg, '__baseline', { value: true, enumerable: false });
  for (const id in reg) {
    const e = reg[id];
    if (e.capital && CAPITALS[e.capital.name]) e.capital.name = CAPITALS[e.capital.name];
  }
  const factor = {};
  for (const id in reg) { const e = reg[id]; factor[id] = GROWTH(e); e.pop = Math.round((e.pop || 0) * factor[id]); e.gdp = (e.gdp || 0) * factor[id]; }
  for (const p of provinces) if (p.pop) p.pop = Math.round(p.pop * (factor[p.a3] || 1.08));
}
