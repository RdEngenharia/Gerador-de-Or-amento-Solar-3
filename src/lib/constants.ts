export const hspCapitais = [
    { capital: "Aracaju", hsp: 5.23 }, { capital: "Belém", hsp: 4.88 }, { capital: "Belo Horizonte", hsp: 5.21 },
    { capital: "Boa Vista", hsp: 5.34 }, { capital: "Brasília", hsp: 5.48 }, { capital: "Campo Grande", hsp: 5.25 },
    { capital: "Cuiabá", hsp: 5.11 }, { capital: "Curitiba", hsp: 4.08 }, { capital: "Florianópolis", hsp: 4.02 },
    { capital: "Fortaleza", hsp: 5.82 }, { capital: "Goiânia", hsp: 5.28 }, { capital: "João Pessoa", hsp: 5.52 },
    { capital: "Macapá", hsp: 4.95 }, { capital: "Maceió", hsp: 5.38 }, { capital: "Manaus", hsp: 4.42 },
    { capital: "Natal", hsp: 5.61 }, { capital: "Palmas", hsp: 5.39 }, { capital: "Porto Alegre", hsp: 4.15 },
    { capital: "Porto Velho", hsp: 4.62 }, { capital: "Recife", hsp: 5.31 }, { capital: "Rio Branco", hsp: 4.55 },
    { capital: "Rio de Janeiro", hsp: 4.68 }, { capital: "Salvador", hsp: 5.22 }, { capital: "São Luís", hsp: 5.35 },
    { capital: "São Paulo", hsp: 4.35 }, { capital: "Teresina", hsp: 5.68 }, { capital: "Vitória", hsp: 4.87 }
].sort((a, b) => a.capital.localeCompare(b.capital));

export const inversoresPadrao = ["Solis", "Huawei", "Deye", "Auxsol", "FoxEss", "Hoymiles", "Growatt", "Fronius", "Sungrow", "LuxPower", "Outro"];
export const paineisPadrao = ["Honor Solar", "Astronergy", "Gokin", "Osda", "JA Solar", "Risen", "Canadian", "Jinko", "Maxeon", "Ronma", "Longi", "DMEGC", "Outro"];
export const tiposSistema = ["On-Grid", "Híbrido", "Bombeamento Solar", "Avulso"] as const;
export const estruturasAvulso = ["Telhado Metálico", "Fibrocimento", "Solo"] as const;
export const bateriasPadrao = [
  "UniPower",
  "Pylontech",
  "Deye",
  "Growatt",
  "Felicity",
  "Freedom Won",
  "Outro"
].sort((a, b) => a.localeCompare(b));
