// Catálogo de modelos e limites do "antifraude do absurdo".
// Os limites não dizem o que é normal: dizem o que é impossível para o carro,
// mesmo preparado. Marca fora deles fica "suspeita" e some dos rankings até um
// moderador liberar.

export type Modelo = {
  id: string;
  nome: string;
  z100Min: number; // 0 a 100 mais rápido que isto (s) é suspeito
  vmaxMax: number; // velocidade acima disto (km/h) é suspeita
  rpmMax: number;  // giro acima disto é suspeito
};

export const MODELOS: Modelo[] = [
  { id: "civic_ef", nome: "Honda Civic 88–91", z100Min: 4.0, vmaxMax: 240, rpmMax: 9500 },
  { id: "civic_eg", nome: "Honda Civic 92–95", z100Min: 4.0, vmaxMax: 240, rpmMax: 9500 },
  { id: "civic_ek", nome: "Honda Civic 96–00", z100Min: 4.0, vmaxMax: 240, rpmMax: 9500 },
  { id: "crx_delsol", nome: "Honda CRX / Del Sol", z100Min: 4.0, vmaxMax: 240, rpmMax: 9500 },
  { id: "integra", nome: "Honda / Acura Integra", z100Min: 4.0, vmaxMax: 245, rpmMax: 9500 },
  { id: "accord", nome: "Honda Accord", z100Min: 4.5, vmaxMax: 240, rpmMax: 8500 },
  { id: "prelude", nome: "Honda Prelude", z100Min: 4.5, vmaxMax: 245, rpmMax: 9000 },
  { id: "impreza_gc", nome: "Subaru Impreza 93–00", z100Min: 3.5, vmaxMax: 250, rpmMax: 8500 },
  { id: "outro", nome: "Outro", z100Min: 3.0, vmaxMax: 250, rpmMax: 11000 },
];

export function modelo(id: string | null | undefined): Modelo {
  return MODELOS.find((m) => m.id === id) ?? MODELOS[MODELOS.length - 1];
}

type Medidas = {
  z100?: number | null;
  vmax?: number | null;
  rpm_max?: number | null;
  dist_km?: number | null;
};

// Devolve o motivo da suspeita, ou null se a marca é plausível.
export function suspeita(m: Modelo, v: Medidas): string | null {
  if (v.z100 != null && v.z100 < m.z100Min)
    return `0 a 100 em ${v.z100.toFixed(1)} s é rápido demais para ${m.nome}`;
  if (v.vmax != null && v.vmax > m.vmaxMax)
    return `${v.vmax} km/h é demais para ${m.nome}`;
  if (v.rpm_max != null && v.rpm_max > m.rpmMax)
    return `${v.rpm_max} rpm é giro demais para ${m.nome}`;
  if (v.z100 != null && v.vmax != null && v.vmax < 100)
    return "tem 0 a 100 mas a velocidade máxima ficou abaixo de 100 km/h";
  if (v.vmax != null && v.dist_km != null && v.vmax >= 60 && v.dist_km < 0.1)
    return "velocidade alta sem distância percorrida";
  return null;
}
