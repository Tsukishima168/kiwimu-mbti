import { test, expect } from 'vitest';
import { dessertOrderUrl } from './dessertOrder';
test('only available matching products open directly', () => {
  const item = { menu_item_id:'00000000-1111-2222-3333-444444444444', mbti_type:'INFJ', is_available:true };
  expect(dessertOrderUrl('INFJ-A', item)).toContain('/product/'+item.menu_item_id+'?from=mbti_result_dessert');
  for (const data of [null,{...item,is_available:false},{...item,mbti_type:'ENFP'},{...item,menu_item_id:'../'}])
    expect(dessertOrderUrl('INFJ-A', data)).toContain('map.kiwimu.com/menu');
});
