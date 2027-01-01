import { fireEvent, render as renderComponent, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../services/queryClient';

export * from '@testing-library/react';
export function render(ui) {
    const client = createQueryClient();
    return renderComponent(ui, { wrapper: ({ children }) =>
        <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}

/** Opens one of our dropdowns and clicks an option, as a user would. */
export function choose(field, value) {
    const option = [...field.parentElement.querySelectorAll('option')].find(item => item.value === value);
    fireEvent.click(field);
    fireEvent.click(screen.getByRole('option', { name: option.textContent }));
}
