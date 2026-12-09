// Mỗi mục điều hướng có một trang HTML thật, dùng chung giao diện nguồn.
export const sitePages=Object.freeze([
  {file:'bo-suu-tap.html',route:'#collections',title:'Bộ sưu tập'},
  {file:'bim-ta.html',route:'#category/diaper',title:'Bỉm & tã cho bé'},
  {file:'giay-khan-uot.html',route:'#category/tissue',title:'Giấy & khăn ướt'},
  {file:'uu-dai.html',route:'#offers',title:'Ưu đãi hôm nay'},
  {file:'goc-ba-me.html',route:'#journal',title:'Góc của ba mẹ'},
  {file:'don-hang.html',route:'#orders',title:'Đơn hàng & biên lai',private:true},
  {file:'bai-viet.html',route:'#journal',title:'Cẩm nang cho ba mẹ'}
]);
export const findSitePage=path=>sitePages.find(page=>'/'+page.file===path);
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderSitePage(source,path,shopName='TH luxsury'){
  const page=findSitePage(path);
  if(!page)return source;
  let html=source.replace(/<title>[\s\S]*?<\/title>/,`<title>${escape(page.title)} | ${escape(shopName)}</title>`)
    .replace(/<body(?:\s[^>]*)?>/,`<body data-page-route="${escape(page.route)}">`);
  if(page.private)html=html.replace('</head>','  <meta name="robots" content="noindex,nofollow">\n</head>');
  return html;
}
