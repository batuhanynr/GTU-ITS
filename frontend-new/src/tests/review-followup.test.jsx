import React from 'react';
import {render,screen,fireEvent,waitFor,within,act} from './render';
import ChairGrade from '../pages/shared/GradeInternship';
import MemberGrade from '../pages/shared/GradeInternship';
import ChairEarly from '../pages/shared/EarlyEvaluation';
import MemberEarly from '../pages/shared/EarlyEvaluation';
import api from '../services/api';
vi.mock('../services/api',()=>({ default: {get:vi.fn(),post:vi.fn()} }));
vi.mock('../services/authService',()=>({ default: {getCurrentUser:()=>({department:{id:1},role:{name:'Commission Chair'}}),getToken:()=> 'review'} }));
const terms=[{id:1,name:'Review',startDate:'2028-01-01T00:00:00Z',endDate:'2028-12-31T00:00:00Z'}];
const row=(name,id,grade=null)=>({id:String(id),studentNumber:String(id),name,currentInternship:{id,grade,internshipOrder:'STAJ1',company:'Review',startDate:'2028-06-01',endDate:'2028-07-01',durationDays:20}});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const setgrade=(name,value)=>fireEvent.click(within(screen.getByText(name).closest('tr')).getByRole('button', {name: value === 'S' ? 'Başarılı' : 'Başarısız'}));
beforeEach(()=>{vi.clearAllMocks();vi.spyOn(window,'confirm').mockReturnValue(false);window.URL.createObjectURL=vi.fn(()=> 'blob:review');window.URL.revokeObjectURL=vi.fn();vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});});
afterEach(()=>vi.restoreAllMocks());
describe.each([['Başkan',ChairGrade],['Üye',MemberGrade]])('%s kayıt sonrası veri koruması',(_,Component)=>{
 test('Kayıt beklerken yazılan ikinci öğrencinin notu kaybolmaz',async()=>{
  const pending=deferred();let saved=false;
  api.get.mockImplementation(async url=>({data:url.endsWith('/terms')?terms:[row('Alice',101,saved?'S':null),row('Bob',102)]}));
  api.post.mockReturnValue(pending.promise);render(<Component/>);await screen.findByText('Alice');setgrade('Alice','S');fireEvent.click(screen.getByText('Tüm Notları Kaydet'));
  const other=within(screen.getByText('Bob').closest('tr')).getByRole('button', {name:'Başarısız'});const blocked=other.disabled;if(!blocked)setgrade('Bob','U');
  saved=true;await act(async()=>pending.resolve({data:{successCount:1,errorCount:0,errors:[]}}));
  if(!blocked)expect(within(screen.getByText('Bob').closest('tr')).getByRole('button', {name:'Başarısız'})).toHaveAttribute('aria-pressed','true');
 });
 test('Çakışan satır filtreden çıksa da bekleyen düzenleme erişilebilir kalır',async()=>{
  let saved=false;
  api.get.mockImplementation(async url=>({data:url.endsWith('/terms')?terms:saved?[]:[row('Alice',101)]}));
  api.post.mockImplementation(async()=>{saved=true;return {data:{successCount:0,errorCount:1,errors:[{internshipId:101,error:'Conflict: grade was changed by someone else'}]}}});
  render(<Component/>);await screen.findByText('Alice');setgrade('Alice','S');fireEvent.click(screen.getByText('Tüm Notları Kaydet'));
  await waitFor(()=>expect(screen.getByText('Tüm Notları Kaydet')).not.toBeDisabled());
  expect(screen.getByText('Alice')).toBeInTheDocument();expect(within(screen.getByText('Alice').closest('tr')).getByRole('button', {name:'Başarılı'})).toHaveAttribute('aria-pressed','true');
 });
});
describe.each([['Başkan',ChairEarly],['Üye',MemberEarly]])('%s erken değerlendirme çakışma koruması',(_,Component)=>{
 test('Aynı notla değişen açıklama çakışır ve tutanak oluşturulmaz',async()=>{
  const student=row('Alice',101,'S');student.currentInternship.gradeComment='Original';
  api.get.mockImplementation(async url=>({data:url.endsWith('/terms')?terms:[student]}));
  api.post.mockResolvedValue({data:{successCount:0,errorCount:1,errors:[{internshipId:101,error:'Conflict: comment was changed by someone else'}]}});
  render(<Component/>);await screen.findByText('Alice');
  fireEvent.change(screen.getByLabelText('Puana Göre Filtrele:'),{target:{value:'all'}});
  await waitFor(()=>expect(screen.getAllByRole('checkbox')).toHaveLength(2));
  fireEvent.click(screen.getAllByRole('checkbox')[1]);fireEvent.click(screen.getByText(/Erken Değerlendir \(/));
  const modal=document.querySelector('.evaluation-item');
  fireEvent.change(within(modal).getByRole('combobox'),{target:{value:'S'}});
  fireEvent.change(within(modal).getByPlaceholderText('Erken değerlendirme sebebi...'),{target:{value:'Stale reason'}});
  fireEvent.click(document.querySelector('.btn-modal-confirm'));
  await waitFor(()=>expect(document.querySelector('.btn-modal-confirm')).not.toBeDisabled());
  expect(api.post.mock.calls[0][1].grades[0]).toMatchObject({expectedGrade:'S',expectedGradeComment:'Original'});
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(within(modal).getByPlaceholderText('Erken değerlendirme sebebi...')).toHaveValue('Stale reason');
 });
 test('Not isteği ekranda görülen eski notu taşır',async()=>{
  api.get.mockImplementation(async url=>({data:url.endsWith('/terms')?terms:[row('Alice',101)]}));
  api.post.mockResolvedValue({data:{successCount:0,errorCount:1,errors:[{internshipId:101,error:'Test failure'}]}});
  render(<Component/>);await screen.findByText('Alice');fireEvent.click(screen.getAllByRole('checkbox')[1]);fireEvent.click(screen.getByText(/Erken Değerlendir \(/));
  const modal=document.querySelector('.evaluation-item');fireEvent.change(within(modal).getByRole('combobox'),{target:{value:'S'}});fireEvent.change(within(modal).getByPlaceholderText('Erken değerlendirme sebebi...'),{target:{value:'Review'}});fireEvent.click(document.querySelector('.btn-modal-confirm'));
  await waitFor(()=>expect(api.post).toHaveBeenCalled());expect(api.post.mock.calls[0][1].grades[0]).toHaveProperty('expectedGrade',null);
 });
});
describe.each([['Başkan',ChairEarly],['Üye',MemberEarly]])('%s seçili staj tutanağı',(_,Component)=>{
 test('Aynı öğrencinin yalnız seçilen staj IDsi rapora gönderilir',async()=>{
  const first=row('Alice',101),second={...row('Alice',102),id:'101',studentNumber:'101'};second.currentInternship.internshipOrder='STAJ2';
  const minutes={chair:'Başkan',members:['Üye A','Üye B'],internships:[101,102].map(id=>({id,grade:'S',isReported:false,internshipOrder:id===101?'STAJ1':'STAJ2',student:{id:'101',name:'Alice'},company:{name:'Review'}}))};
  api.get.mockImplementation(async url=>({data:url.endsWith('/terms')?terms:url.startsWith('/tutanak')?minutes:[first,second]}));
  api.post.mockImplementation(async url=>url==='/tutanak'?{data:new Blob(['pdf'])}:{data:{successCount:1,errorCount:0,errors:[]}});
  render(<Component/>);await screen.findAllByText('Alice');fireEvent.click(screen.getAllByRole('checkbox')[1]);fireEvent.click(screen.getByText(/Erken Değerlendir \(/));
  const modal=document.querySelector('.evaluation-item');fireEvent.change(within(modal).getByRole('combobox'),{target:{value:'S'}});fireEvent.change(within(modal).getByPlaceholderText('Erken değerlendirme sebebi...'),{target:{value:'Review'}});fireEvent.click(document.querySelector('.btn-modal-confirm'));
  await screen.findByText('1 staj seçildi');fireEvent.click(screen.getByText('PDF indir'));
  await waitFor(()=>expect(api.post.mock.calls.find(([url])=>url==='/tutanak')).toBeTruthy());
  expect(api.post.mock.calls.find(([url])=>url==='/tutanak')[1]).toMatchObject({internshipIds:[101],preview:false,format:'pdf'});
 });
});
