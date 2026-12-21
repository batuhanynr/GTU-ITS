import { render, screen } from '@testing-library/react';
import { Review } from '../portal/Review';

test('missing course and unavailable evidence are distinct', () => {
  const { rerender } = render(<Review review={{kind:'transcript', status:'NOT_ELIGIBLE',
    completed:120, threshold:70, ohs:['PASS','FAIL'], missingOhs:['II']}} />);
  expect(screen.getByText('İSG II dersi transkriptte bulunamadı.')).toBeInTheDocument();
  rerender(<Review review={{kind:'transcript', unreadable:true}} />);
  expect(screen.queryByText(/İSG II/)).toBeNull();
  expect(screen.getByText(/elle kontrol/)).toBeInTheDocument();
});

test('journal flags conflicting and out-of-plan dates in the review', () => {
  render(<Review review={{kind:'report',actual:20,expected:20,missing:[],unknown:0,
    dates:{conflicts:['2026-11-16'],outsidePlan:['2026-08-12'],repeated:[],unreadable:1}}}/>);
  expect(screen.getByText(/Dersle çakışan günler · 16.11.2026/)).toBeInTheDocument();
  expect(screen.getByText(/Plan dışı tarihler · 12.08.2026/)).toBeInTheDocument();
  expect(screen.getByText(/tarihi okunamadı/)).toBeInTheDocument();
});
