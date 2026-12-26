import React, { act } from 'react';
import { mount } from 'enzyme';
import { SearchProvider, useSearch } from './searchBar';

function Probe() {
  const { searchTerm, setSearchTerm } = useSearch();
  return (
    <div>
      <span>{searchTerm}</span>
      <button type="button" onClick={() => setSearchTerm('dosa')}>
        set
      </button>
    </div>
  );
}

describe('searchBar', () => {
  it('provides an empty search term initially', () => {
    const wrapper = mount(
      <SearchProvider>
        <Probe />
      </SearchProvider>,
    );
    expect(wrapper.find('span').prop('children')).toBe('');
  });

  it('updates the search term through setSearchTerm', () => {
    const wrapper = mount(
      <SearchProvider>
        <Probe />
      </SearchProvider>,
    );
    const onClick = wrapper.find('button').prop('onClick') as () => void;
    act(() => {
      onClick();
    });
    wrapper.update();
    expect(wrapper.find('span').prop('children')).toBe('dosa');
  });

  it('throws when useSearch is used outside SearchProvider', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => mount(<Probe />)).toThrow('useSearch must be used within a SearchProvider');
    consoleError.mockRestore();
  });
});
