import { Baby, Car, Dumbbell, Fuel, Gift, GraduationCap, HeartPulse, House, Landmark, PawPrint, Plane, Shirt, ShoppingCart, Smartphone, Smile, Tag, Utensils, Zap, type LucideIcon } from "lucide-react";

/** Ícone e cor de uma categoria, escolhidos pelo nome (sem guardar nada na base de dados). */
export type CategoryLook = { Icon: LucideIcon; hue: number };

const RULES: [RegExp, CategoryLook][] = [
  [/habita|casa|renda|aluguer|condominio|hipoteca|credito hab|home|housing|rent|mortgage/, { Icon: House, hue: 168 }],
  [/mercado|supermercado|alimenta|compras|grocer|food|shopping/, { Icon: ShoppingCart, hue: 28 }],
  [/restaur|cafe|comer|refei|take.?away|dining|coffee/, { Icon: Utensils, hue: 350 }],
  [/combust|gasol|gasoil|fuel|gas station/, { Icon: Fuel, hue: 20 }],
  [/transport|carro|auto|viatura|passe|metro|comboio|uber|taxi|car\b|transit/, { Icon: Car, hue: 215 }],
  [/saude|farmacia|medic|dentist|hospital|health|pharmacy/, { Icon: HeartPulse, hue: 0 }],
  [/lazer|entreten|cinema|jogos|diversao|leisure|fun\b|entertainment/, { Icon: Smile, hue: 265 }],
  [/eletric|luz|energia|agua|gas\b|utilidad|electric|energy|utilit/, { Icon: Zap, hue: 45 }],
  [/telem|telefone|internet|net\b|tv\b|phone|mobile|subscri|assinatura/, { Icon: Smartphone, hue: 195 }],
  [/educa|escola|curso|livro|propina|school|course|tuition|book/, { Icon: GraduationCap, hue: 235 }],
  [/roupa|vestu|calcado|clothes|clothing|apparel/, { Icon: Shirt, hue: 300 }],
  [/viage|ferias|ferias|hotel|voo|trip|travel|holiday|vacation/, { Icon: Plane, hue: 205 }],
  [/animal|animais|veterin|pet\b|cao\b|gato/, { Icon: PawPrint, hue: 35 }],
  [/presente|oferta|donativo|gift|donation/, { Icon: Gift, hue: 330 }],
  [/ginasio|desporto|fitness|gym|sport/, { Icon: Dumbbell, hue: 140 }],
  [/banco|imposto|seguro|taxa|comiss|bank|tax|insurance|fee/, { Icon: Landmark, hue: 215 }],
  [/crianca|filho|bebe|creche|child|baby|kids/, { Icon: Baby, hue: 320 }],
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const OTHER: CategoryLook = { Icon: Tag, hue: 215 };

export function categoryLook(name: string): CategoryLook {
  const n = norm(name);
  for (const [re, look] of RULES) if (re.test(n)) return look;
  return OTHER;
}
