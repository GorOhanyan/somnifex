/** All sections of the portal, in the order of the menu, the home mosaic and the footer. */
export type SectionId = "goroskop" | "natal" | "taro" | "runy" | "orakuly" | "luna" | "sonnik" | "zhurnal" | "imena" | "gadaniya" | "daty" | "para";
export type SectionItem = { id: SectionId; href: string; label: string; text: string; match: RegExp };

export const SECTIONS: SectionItem[] = [
  { id: "goroskop", href: "/goroskop/", label: "Гороскопы", text: "На сегодня, неделю и год для 12 знаков", match: /^\/goroskop\/(?!sovmestimost)/ },
  { id: "natal", href: "/natalnaya-karta/", label: "Натальная карта", text: "Планеты, дома и аспекты по дате рождения", match: /^\/natalnaya-karta\// },
  { id: "taro", href: "/taro/", label: "Таро", text: "Карта дня, расклады и 22 колоды", match: /^\/taro\// },
  { id: "runy", href: "/runy/", label: "Руны", text: "Футарк, славянские, тюркские и другие руны", match: /^\/runy\// },
  { id: "orakuly", href: "/orakuly/", label: "Оракулы", text: "Ленорман, игральные, цыганские карты", match: /^\/orakuly\// },
  { id: "luna", href: "/luna/", label: "Луна", text: "Фазы, лунные дни, календарь стрижек и дел", match: /^\/luna\// },
  { id: "sonnik", href: "/sonnik/", label: "Сонник", text: "Армянский сонник от А до Я и толкователь снов", match: /^\/(sonnik|alphabet|agent|erazahan-)/ },
  { id: "zhurnal", href: "/zhurnal/", label: "Журнал", text: "Знаки, планеты, сны, ритуалы", match: /^\/zhurnal\// },
  { id: "imena", href: "/imena/", label: "Имена", text: "Значение и характер имён", match: /^\/imena\// },
  { id: "gadaniya", href: "/gadaniya/", label: "Гадания", text: "По числам и по буквам, ответ сразу", match: /^\/gadaniya\// },
  { id: "daty", href: "/vazhnye-daty/", label: "Важные даты", text: "Затмения, ретроградные планеты, новолуния", match: /^\/vazhnye-daty\// },
  { id: "para", href: "/goroskop/sovmestimost/", label: "Совместимость", text: "Как ладят знаки в любви и дружбе", match: /^\/goroskop\/sovmestimost\// },
];

export const sectionAt = (path: string) => SECTIONS.find((s) => s.match.test(path));
