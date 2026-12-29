import { create } from 'zustand';

// Shared by the phone navigation: the bottom bar opens the menu drawn by Sidebar,
// and Sidebar tells the top bar the name of the current page.
type UiState = {
    menuOpen: boolean;
    setMenuOpen: (open: boolean) => void;
    page: { title: string; section: string };
    setPage: (page: { title: string; section: string }) => void;
};

const useUiStore = create<UiState>(set => ({
    menuOpen: false,
    setMenuOpen: menuOpen => set({ menuOpen }),
    page: { title: '', section: '' },
    setPage: page => set({ page }),
}));

export default useUiStore;
