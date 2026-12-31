/** Shared copy marks bold phrases as **bold**. <BoldText> renders them; this drops them where only plain text works. */
export const stripBold = (text: string) => text.replace(/\*\*/g, '');
