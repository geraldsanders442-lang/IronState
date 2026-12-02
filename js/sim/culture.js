// Idioma e religião predominantes por país (aproximação grosseira, com a parcela da população que cada um representa).
export const RELIGIONS = { cr: 'Cristianismo católico', cp: 'Cristianismo protestante', co: 'Cristianismo ortodoxo', is: 'Islamismo sunita', ix: 'Islamismo xiita', hi: 'Hinduísmo', bu: 'Budismo', ju: 'Judaísmo', se: 'Sem religião', tr: 'Religiões populares e tradicionais' };
export const LANGUAGES = {
  zh: 'Chinês', es: 'Espanhol', en: 'Inglês', hi: 'Hindi', ar: 'Árabe', bn: 'Bengali', pt: 'Português', ru: 'Russo', ur: 'Urdu', id: 'Indonésio/Malaio', fr: 'Francês', de: 'Alemão', ja: 'Japonês', sw: 'Suaíli',
  tr: 'Turco', vi: 'Vietnamita', fa: 'Persa', ko: 'Coreano', it: 'Italiano', th: 'Tailandês', am: 'Amárico', tl: 'Filipino', pl: 'Polonês', uk: 'Ucraniano', nl: 'Holandês', my: 'Birmanês', uz: 'Uzbeque', xx: 'Outros idiomas',
};

// "PAÍS idioma parcela religião parcela"
const T = `AFG fa 50 is 90;ALB xx 98 is 57;DZA ar 85 is 98;AGO pt 70 cr 55;ARG es 97 cr 66;ARM xx 98 co 93;AUS en 80 se 40;AUT de 89 cr 57;AZE tr 92 ix 63;BHS en 95 cp 65;BHR ar 80 ix 45;BGD bn 98 is 91;BLR ru 70 co 73;BEL nl 58 cr 55;BLZ en 63 cr 40;BEN fr 40 cr 48;BTN xx 90 bu 75;BOL es 83 cr 70;BIH xx 95 is 51;BWA en 60 cp 65;BRA pt 99 cr 62;BRN id 85 is 80;BGR xx 85 co 60;BFA fr 30 is 63;BDI xx 98 cr 60;KHM xx 96 bu 97;CMR fr 55 cr 40;CAN en 70 se 35;CPV pt 80 cr 77;CAF fr 30 cr 50;TCD ar 40 is 55;CHL es 99 cr 55;CHN zh 92 se 52;COL es 99 cr 70;COM ar 50 is 98;COG fr 60 cr 50;COD fr 50 cr 45;CRI es 98 cr 55;CIV fr 55 is 43;HRV xx 96 cr 79;CUB es 99 cr 58;CYP xx 80 co 89;CZE xx 95 se 70;DNK xx 90 cp 72;DJI ar 40 is 94;DOM es 98 cr 55;ECU es 93 cr 70;EGY ar 98 is 90;SLV es 99 cp 40;GNQ es 70 cr 85;ERI xx 90 co 50;EST xx 69 se 60;SWZ en 50 cp 60;ETH am 35 co 43;FJI en 50 cp 45;FIN xx 87 cp 66;FRA fr 95 cr 47;GAB fr 80 cr 50;GMB en 40 is 96;GEO xx 87 co 83;DEU de 95 se 42;GHA en 67 cp 45;GRC xx 95 co 90;GTM es 70 cp 42;GIN fr 30 is 89;GNB pt 33 is 46;GUY en 90 cp 40;HTI fr 40 cr 55;HND es 98 cp 45;HUN xx 95 cr 40;ISL xx 95 cp 63;IND hi 55 hi 79;IDN id 90 is 87;IRN fa 60 ix 90;IRQ ar 78 ix 62;IRL en 95 cr 69;ISR xx 70 ju 74;ITA it 95 cr 74;JAM en 95 cp 65;JPN ja 99 se 60;JOR ar 98 is 95;KAZ ru 55 is 70;KEN sw 60 cp 52;KIR xx 95 cr 58;PRK ko 99 se 90;KOR ko 99 se 56;KOS xx 92 is 95;KWT ar 80 is 60;KGZ xx 70 is 90;LAO xx 80 bu 65;LVA xx 62 cp 35;LBN ar 95 ix 31;LSO en 40 cp 50;LBR en 80 cp 75;LBY ar 95 is 97;LTU xx 85 cr 74;LUX fr 70 cr 60;MDG fr 25 tr 45;MWI en 30 cp 55;MYS id 70 is 63;MDV xx 98 is 99;MLI fr 25 is 93;MLT en 80 cr 83;MRT ar 80 is 99;MUS fr 60 hi 48;MEX es 98 cr 78;MDA xx 80 co 90;MNG xx 90 bu 52;MNE xx 95 co 72;MAR ar 90 is 99;MOZ pt 55 cr 30;MMR my 70 bu 88;NAM en 40 cp 70;NPL hi 25 hi 81;NLD nl 95 se 55;NZL en 90 se 48;NIC es 97 cp 40;NER fr 20 is 99;NGA en 55 is 51;MKD xx 90 co 65;NOR xx 95 cp 65;OMN ar 80 is 45;PAK ur 80 is 96;PSX ar 98 is 97;PAN es 92 cr 65;PNG en 50 cp 65;PRY es 85 cr 88;PER es 85 cr 76;PHL tl 80 cr 79;POL pl 97 cr 85;PRT pt 99 cr 80;QAT ar 60 is 65;ROU xx 91 co 81;RUS ru 86 co 63;RWA xx 98 cr 43;SAU ar 90 is 85;SEN fr 40 is 96;SRB xx 88 co 85;SLE en 50 is 78;SGP en 50 bu 31;SVK xx 80 cr 62;SVN xx 90 cr 58;SLB en 60 cp 73;SOM ar 15 is 99;ZAF en 40 cp 70;SDS en 40 cp 40;ESP es 98 cr 55;LKA xx 87 bu 70;SDN ar 75 is 95;SUR nl 60 hi 22;SWE xx 90 se 50;CHE de 63 cr 35;SYR ar 90 is 74;TWN zh 95 bu 35;TJK fa 85 is 96;TZA sw 90 cr 40;THA th 90 bu 94;TLS pt 35 cr 97;TGO fr 40 cr 45;TTO en 95 cp 30;TUN ar 98 is 99;TUR tr 85 is 89;TKM xx 85 is 90;UGA en 40 cp 45;UKR uk 70 co 70;ARE ar 50 is 65;GBR en 95 se 45;USA en 80 cp 45;URY es 98 se 45;UZB uz 85 is 94;VUT en 60 cp 70;VEN es 99 cr 72;VNM vi 87 se 70;YEM ar 98 is 65;ZMB en 50 cp 75;ZWE en 50 cp 75;SOL ar 10 is 99;CYN tr 95 is 95;SAH ar 90 is 99;GRL xx 90 cp 90;PRI es 95 cr 55;HKG zh 90 se 55;MAC zh 90 bu 40`;

const MAP = Object.fromEntries(T.split(';').map(x => { const [a3, l, ls, r, rs] = x.trim().split(' '); return [a3, [l, +ls / 100, r, +rs / 100]]; }));

// Parcelas mundiais de idiomas e religiões, ponderadas pela população atual de cada Estado.
export function worldCulture(s, data) {
  const lang = {}, rel = {};
  let total = 0;
  for (const id in s.world.c) {
    const c = s.world.c[id], e = s.world.ents?.[id];
    const row = MAP[id] || MAP[e?.origin] || MAP[e?.secededFrom] || MAP[data.reg[id]?.parent];
    total += c.pop;
    if (!row) continue;
    const [l, ls, r, rs] = row;
    lang[l] = (lang[l] || 0) + c.pop * ls;
    rel[r] = (rel[r] || 0) + c.pop * rs;
  }
  const rows = (obj, names, other) => {
    const known = Object.entries(obj).filter(([k]) => k !== 'xx').map(([k, v]) => ({ key: k, name: names[k] || k, pop: v })).sort((a, b) => b.pop - a.pop);
    const rest = total - known.reduce((n, x) => n + x.pop, 0);
    return [...known, { key: 'other', name: other, pop: Math.max(0, rest) }];
  };
  return { total, languages: rows(lang, LANGUAGES, 'Outros idiomas'), religions: rows(rel, RELIGIONS, 'Outras ou não classificadas') };
}
