export function dessertOrderUrl(type: string, match: {mbti_type?: string; menu_item_id?: string; is_available?: boolean} | null) {
  const code = type.split('-')[0];
  if (match?.mbti_type === code && match.is_available === true &&
      typeof match.menu_item_id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(match.menu_item_id)) {
    return 'https://shop.kiwimu.com/product/' + match.menu_item_id + '?from=mbti_result_dessert&mbti=' + encodeURIComponent(code);
  }
  return 'https://map.kiwimu.com/menu?from=mbti_result_dessert&mbti=' + encodeURIComponent(type);
}
