import { LANGUAGE_LOCALE, translate, type Language } from "../language";
import { pt } from "./pt";
import { en } from "./en";

/** Núcleo dos textos (sem React nem rede): permite usar `tr()` em qualquer ficheiro, também nos testes. */
type PtKey = keyof typeof pt;
type PluralBase<K> = K extends `${infer B}_one` | `${infer B}_other` ? B : never;
/** Chave de texto; as de plural ("x_one"/"x_other") usam-se só como "x" com a variável n. */
export type TKey = PtKey | PluralBase<PtKey>;
export type Vars = Record<string, string | number>;
export const DICTS = { pt, en } as unknown as Record<Language, Record<string, string>>;

let current: Language = "pt";
/** O servidor atende vários pedidos ao mesmo tempo, cada um no seu idioma: quem chama diz de onde ler o idioma do pedido. */
let resolver: (() => Language | undefined) | null = null;
export const setLanguageResolver = (fn: (() => Language | undefined) | null) => { resolver = fn; };
export const setCurrentLanguage = (l: Language) => { current = l; };
/** Idioma atual para código fora de componentes (mensagens, ficheiros exportados). */
export const currentLanguage = (): Language => resolver?.() ?? current;
export const tNow = (key: TKey, vars?: Vars) => translate(DICTS, currentLanguage(), key, vars);
/** Atalho (nome curto, sem colidir com variáveis `t`) para componentes e código normal. Ao mudar de idioma a app volta a desenhar-se (ver LanguageBoundary). */
export const tr = tNow;
/** Código de formato (datas, números) do idioma atual, por exemplo "pt-PT" ou "en-GB". */
export const currentLocale = () => LANGUAGE_LOCALE[currentLanguage()];

/** Número já em texto (com ponto) → com vírgula nas casas decimais quando a app está em português. */
export const localDecimal = (text: string): string => (currentLanguage() === "pt" ? text.replace(".", ",") : text);
