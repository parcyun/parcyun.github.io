export function validateIssueComment(value){
 const text=String(value||'').normalize('NFKC').trim();
 if(!text)return '댓글을 입력해 주세요.';
 if(text.length>300)return '댓글은 300자까지 작성할 수 있어요.';
 const compact=text.toLowerCase().replace(/[\s\p{P}\p{S}\p{Cf}]/gu,'');
 const fold=value=>value.normalize('NFKC').replace(/[0-9]/g,'').replace(/(.)\1+/gu,'$1');
 const checked=fold(compact).replaceAll('시발점','');
 const forbidden=['씨발','시발','씨이발','시이발','씨벌','시벌','ㅆㅣㅂㅏㄹ','ㅅㅣㅂㅏㄹ','ㅅㅂ','ㅆㅂ','병신','ㅂㅅ','개새끼','새끼야','너죽어','니가죽어','죽여버','자살해','너꺼져','멍청이','느금마','니애미','니애비','좆','지랄','ㅈㄹ','꺼져라','성폭행해','강간해','fuck','shit','bitch','nigger','nigga'];
 if(forbidden.some(word=>checked.includes(fold(word))))return '부적절한 표현을 빼고 다시 작성해 주세요.';
 if(/^(?:꺼져|죽어)[.!?\s]*$/.test(text))return '서로를 존중하는 말로 작성해 주세요.';
 if(/01[016789]\d{7,8}/.test(compact)||/\d{6}[ -]?[1-4]\d{6}/.test(text))return '개인정보를 빼고 다시 작성해 주세요.';
 if(/https?:|www\.|<\/?[a-z][^>]*>|[\w.+-]+@[\w.-]+\.[a-z]{2,}|01[016789][ -]?\d{3,4}[ -]?\d{4}/i.test(text.replace(/\s/g,'')))return '링크나 개인정보를 빼고 다시 작성해 주세요.';
 return '';
}
