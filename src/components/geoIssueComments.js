export function validateIssueComment(value){
  const text=String(value||'').normalize('NFKC').trim();
  if(!text)return '댓글을 입력해 주세요.';
  if(text.length>300)return '댓글은 300자까지 작성할 수 있어요.';
  const compact=text.toLowerCase().replace(/[\s\p{P}\p{S}\u200b-\u200f\ufeff]/gu,'');
  if(['씨발','시발','ㅅㅂ','ㅆㅂ','병신','ㅂㅅ','개새끼','너죽어','니가죽어','죽여버','자살해','너꺼져','멍청이','fuck','shit','bitch'].some(word=>compact.replaceAll('시발점','').includes(word.normalize('NFKC'))))return '부적절한 표현을 빼고 다시 작성해 주세요.';
  if(/^(?:꺼져|죽어)[.!?\s]*$/.test(text))return '서로를 존중하는 말로 작성해 주세요.';
  if(/01[016789]\d{7,8}/.test(compact))return '개인정보를 빼고 다시 작성해 주세요.';
  if(/https?:|www\.|<\/?[a-z][^>]*>|[\w.+-]+@[\w.-]+\.[a-z]{2,}|01[016789][ -]?\d{3,4}[ -]?\d{4}/i.test(text.replace(/\s/g,'')))return '링크나 개인정보를 빼고 다시 작성해 주세요.';
  return '';
}
