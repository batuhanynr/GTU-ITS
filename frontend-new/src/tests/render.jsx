import { render as renderComponent } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../services/queryClient';

export * from '@testing-library/react';
export function render(ui) {
    const client = createQueryClient();
    return renderComponent(ui, { wrapper: ({ children }) =>
        <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
