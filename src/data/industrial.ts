import type { CareerConfig } from "@/data/curriculum";

export const industrialConfig = {
  id: "industrial" as const,
  name: "Ingeniería Industrial",
  shortName: "Ing. Industrial",
  referenceUrl: "https://www.unimagdalena.edu.co/presentacionPrograma/Programa/1007",
  description:
    "Programa enfocado en la optimización de procesos industriales, diseño en ingeniería, productividad, competitividad, rentabilidad y sostenibilidad empresarial.",
  storagePrefix: "malla-industrial",
  englishIds: ["eng1", "eng2", "eng3", "eng4", "eng5"],
  semesters: [
    {
      number: 1, year: 1,
      courses: [
        { id: "calcdif",   name: "Cálculo Diferencial", credits: 4 },
        { id: "catedra",  name: "Cátedra Global", credits: 2 },
        { id: "eng1",      name: "General English I", credits: 2 },
        { id: "introindu",  name: "Introducción a la Ingeniería Industrial", credits: 2 },
        { id: "dibing",   name: "Dibujo para Ingeniería", credits: 2 },
        { id: "proclec",   name: "Procesos Lectores y Escriturales", credits: 2 },
        { id: "formhum",   name: "Formación Humanística y Ciudadana", credits: 2 },
        { id: "razonmat", name: "Razonamiento y Representación Matemática", credits: 2 },
      ],
    },
    {
      number: 2, year: 1,
      courses: [
        { id: "alglin",    name: "Álgebra Lineal", credits: 3 },
        { id: "calcint",   name: "Cálculo Integral", credits: 4 },
        { id: "exporal",   name: "Expresión Oral y Argumentación", credits: 2 },
        { id: "eng2",      name: "General English II", credits: 2 },
        { id: "fisicamec", name: "Física Mecánica", credits: 4 },
        { id: "prog",      name: "Programación", credits: 3 },
      ],
    },
    {
      number: 3, year: 2,
      courses: [
        { id: "calorond",  name: "Calor y Ondas", credits: 4 },
        { id: "dibind",    name: "Dibujo Industrial", credits: 2 },
        { id: "ecuadif",   name: "Ecuaciones Diferenciales", credits: 3 },
        { id: "eng3",      name: "General English III", credits: 2 },
        { id: "probest",   name: "Probabilidad y Estadística", credits: 3 },
        { id: "quigen",    name: "Química General", credits: 4 },

      ],
    },
    {
      number: 4, year: 2,
      courses: [
        { id: "cietecmat", name: "Ciencia y Tecnología de los Materiales", credits: 3 },
        { id: "concosope", name: "Contabilidad y Costeo de Operaciones", credits: 3 },
        { id: "elecmagne", name: "Electricidad y Magnetismo", credits: 4 },
        { id: "estinf",    name: "Estadística Inferencial", credits: 3 },
        { id: "estca",     name: "Estática", credits: 3},
        { id: "eng4",      name: "General English IV", credits: 2 },
      ],
    },
    {
      number: 5, year: 3,
      courses: [
        { id: "diexpe",   name:  "Diseño de Experimentos", credits: 3 },
        { id: "econo",     name: "Economía", credits: 3 },
        { id: "eng5",      name: "General English V", credits: 2 },
        { id: "invop",     name: "Investigación de Operaciones Determinísticas", credits: 3 },
        { id: "resmafa",   name: "Resistencia de Materiales de Fabricación", credits: 4 },
        { id: "termo",     name: "Termodinámica", credits: 3 },
      ],
    },
    {
      number: 6, year: 3,
      courses: [
        { id: "admorg",    name: "Administración y Organizaciones", credits: 3 },
        { id: "disproto",  name: "Diseño y Prototipado", credits: 2 },
        { id: "ingmerca",  name: "Ingeniería de Mercados", credits: 3 },
        { id: "ingmetiem", name: "Ingeniería de Métodos y Tiempos", credits: 3 },
        { id: "invopepro", name: "Investigación de Operaciones Probabilísticas", credits: 3 },
        { id: "procindu",  name: "Procesos Industriales", credits: 4 },
      ],
    },
    {
      number: 7, year: 4,
      courses: [
        { id: "conestpro", name: "Control Estadístico de Procesos", credits: 3 },
        { id: "diseoper",  name: "Diseño de Operaciones", credits: 3 },
        { id: "elecprof1", name: "Electiva de Profundización I", credits: 2 },
        { id: "etica",     name: "Ética en Ingeniería Industrial", credits: 2 },
        { id: "ingfina",   name: "Ingeniería Financiera", credits: 3 },
        { id: "metodinv",  name: "Metodología y Técnicas de Investigación en Ingeniería", credits: 2 },
        { id: "sisintges", name: "Sistemas Integrados de Gestión", credits: 3 },
      ],
    },
    {
      number: 8, year: 4,
      courses: [
        { id: "elecprof2", name: "Electiva de Profundización II", credits: 2 },
        { id: "gereopera", name: "Gerencia de Operaciones", credits: 3 },
        { id: "ingproy",   name: "Ingeniería de Proyectos", credits: 3 },
        { id: "pensist",   name: "Pensamiento de Sistemas", credits: 2 },
        { id: "propinv",   name: "Propuesta de Investigación en Ingeniería", credits: 2 },
        { id: "relaindu",  name: "Relaciones Industriales", credits: 3 },
        { id: "simope",    name: "Simulación de Operaciones", credits: 3 },
      ],
    },
    {
      number: 9, year: 5,
      courses: [
        { id: "dinsist",   name: "Dinámica de Sistemas", credits: 3 },
        { id: "disinsgen", name: "Diseño de Instalaciones y Gestión Energética", credits: 3 },
        { id: "disinopro", name: "Diseño e Innovación de Productos", credits: 3 },
        { id: "elecprof3", name: "Electiva de Profundización III", credits: 2 },
        { id: "loginte",   name: "Logística Integral", credits: 3 },
        { id: "proyculm", name: "Proyecto Culminante de Diseño", credits: 2 },
      ],
    },
  ],
  courseAreas: {
    catedra: "formacion-general",
    proclec: "formacion-general",
    razonmat: "formacion-general",
    exporal: "formacion-general",
    formhum: "formacion-general",
    eng1: "formacion-general",
    eng2: "formacion-general",
    eng3: "formacion-general",
    eng4: "formacion-general",
    eng5: "formacion-general",

    calcdif: "ciencias-basicas",
    calcint: "ciencias-basicas",
    ecuadif: "ciencias-basicas",
    alglin: "ciencias-basicas",
    fisicamec: "ciencias-basicas",
    calorond: "ciencias-basicas",
    elecmagne: "ciencias-basicas",
    quigen: "ciencias-basicas",

    dibing: "ciencias-ingenieria",
    dibind: "ciencias-ingenieria",
    prog: "ciencias-ingenieria",
    cietecmat: "ciencias-ingenieria",
    estca: "ciencias-ingenieria",
    resmafa: "ciencias-ingenieria",
    termo: "ciencias-ingenieria",

    probest: "ingenieria-aplicada",
    estinf: "ingenieria-aplicada",
    diexpe: "ingenieria-aplicada",
    diseoper: "ingenieria-aplicada",
    ingmetiem: "ingenieria-aplicada",
    gereopera: "ingenieria-aplicada",
    procindu: "ingenieria-aplicada",
    loginte: "ingenieria-aplicada",
    conestpro: "ingenieria-aplicada",
    invop: "ingenieria-aplicada",
    invopepro: "ingenieria-aplicada",
    simope: "ingenieria-aplicada",
    dinsist: "ingenieria-aplicada",
    concosope: "ingenieria-aplicada",
    econo: "ingenieria-aplicada",
    ingmerca: "ingenieria-aplicada",
    ingfina: "ingenieria-aplicada",
    admorg: "ingenieria-aplicada",
    relaindu: "ingenieria-aplicada",
    pensist: "ingenieria-aplicada",
    sisintges: "ingenieria-aplicada",
    etica: "ingenieria-aplicada",
    introindu: "ingenieria-aplicada",
    ingproy: "ingenieria-aplicada",
    disinopro: "ingenieria-aplicada",
    disinsgen: "ingenieria-aplicada",
    elecprof1: "ingenieria-aplicada",
    elecprof2: "ingenieria-aplicada",
    elecprof3: "ingenieria-aplicada",

    disproto: "complementaria-investigacion",
    metodinv: "complementaria-investigacion",
    propinv: "complementaria-investigacion",
    proyculm: "complementaria-investigacion",
  },
  prerequisites: [
    // English chain
    ["eng1",      "eng2"],
    ["eng2",      "eng3"],
    ["eng3",      "eng4"],
    ["eng4",      "eng5"],

    // Expresión oral
    ["proclec",   "exporal"],

    // Matemáticas
    ["calcdif",   "calcint"],
    ["calcint",   "ecuadif"],
    ["calcint", "estca"],

    // Física
    ["calcdif",   "fisicamec"],
    ["fisicamec", "calorond"],
    ["calorond",  "elecmagne"],

    //Dibujo
    ["dibing", "dibind"],

    //Mecanica Aplicada y Materiales
    ["quigen", "cietecmat"],
    ["fisicamec", "estca"],
    ["cietecmat", "resmafa"],
    ["estca", "resmafa"],
    ["calorond", "termo"],

    //Estadistico
    ["calcint", "probest"],
    ["probest", "estinf"],
    ["estinf", "diexpe"],

    //Operaciones
    ["ingmetiem", "diseoper"],
    ["diexpe", "ingmetiem"],
    ["diseoper", "gereopera"],
    ["resmafa", "procindu"],
    ["termo", "procindu"],
    ["gereopera", "loginte"],

    //METODOS CUANTITATIVOS
    ["diexpe", "conestpro"],
    ["alglin", "invop"],
    ["invop", "invopepro"],
    ["invopepro", "simope"],
    ["pensist", "dinsist"],

    //Administrativo
    ["prog", "concosope"],
    ["concosope", "econo"],
    ["econo", "ingmerca"],
    ["ingmerca", "ingfina"],
    ["econo", "admorg"],
    ["admorg", "relaindu"],
    ["sisintges", "pensist"],
    ["admorg", "sisintges"],

    //Diseño
    ["ingproy", "disinopro"],
    ["simope", "disinsgen"],

    //Investigacion
    ["disproto", "metodinv"],
    ["metodinv", "propinv"],
    ["propinv", "proyculm"],

  ],
  creditLocks: {
    disproto: 0.30,
    elecprof1: 0.66,
    elecprof2: 0.66,
    elecprof3: 0.66,
    etica: 0.65,
    ingproy: 0.70,
  },
} satisfies CareerConfig;
