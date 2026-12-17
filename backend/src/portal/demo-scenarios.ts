export const demoStudentId = (index: number) => 'its-demo-student-' + String(index).padStart(3, '0');

export const demoScenarios = [
  { id: demoStudentId(140), label: 'İlk başvuru' },
  { id: demoStudentId(101), label: 'Komisyon incelemesi' },
  { id: demoStudentId(111), label: 'Düzeltme bekleyen başvuru' },
  { id: demoStudentId(121), label: 'Onaylı staj ve rapor teslimi' },
  { id: demoStudentId(0), label: 'İkinci staj başvurusu' },
  { id: demoStudentId(141), label: 'OBS ile dönem içi planlama' },
];
