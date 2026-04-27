import { useState, useEffect } from 'react';

// Backend API URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

interface Parent {
  id: number;
  location: string;
  fageTag: string;
}

interface Kid {
  id: number;
  name: string;
  age: number | null;
  status: '0' | '1'; // '0' = checked out, '1' = checked in
  parentId: number;
  parent: Parent | null;
  createdAt: string;
  updatedAt: string;
}

interface DashboardCounts {
  checkedIn: number;
  checkedOut: number;
  total: number;
}

/**
 * Staff view of Daniel-form kids: counts, filter/search, and per-card check-in / check-out toggles via API.
 */
export function Dashboard() {
  const [kids, setKids] = useState<Kid[]>([]);
  const [counts, setCounts] = useState<DashboardCounts>({ checkedIn: 0, checkedOut: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [filter, setFilter] = useState<'all' | 'checked-in' | 'checked-out'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingIds, setUpdatingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    fetchKids();
  }, []);

  /** Loads kids list and aggregate counts from `/daniel-form/dashboard/kids`. */
  const fetchKids = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await fetch(`${API_BASE_URL}/daniel-form/dashboard/kids`);
      const data = await response.json();

      if (data.success) {
        setKids(data.data);
        setCounts(data.counts);
      } else {
        setError(data.message || 'Failed to load kids data');
      }
    } catch (err) {
      console.error('Error fetching kids:', err);
      setError('Failed to load kids data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /** Flips a child between checked-in (`1`) and checked-out (`0`) and PATCHes the server. */
  const handleStatusToggle = async (kidId: number, currentStatus: '0' | '1') => {
    const newStatus = currentStatus === '1' ? '0' : '1';
    
    try {
      setUpdatingIds(prev => new Set(prev).add(kidId));
      const response = await fetch(
        `${API_BASE_URL}/daniel-form/dashboard/kids/${kidId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      const data = await response.json();

      if (data.success) {
        // Update local state
        setKids(prevKids =>
          prevKids.map(kid =>
            kid.id === kidId
              ? { ...kid, status: newStatus as '0' | '1', updatedAt: data.data.updatedAt }
              : kid
          )
        );
        // Update counts
        setCounts(prev => ({
          checkedIn: prev.checkedIn + (newStatus === '1' ? 1 : -1),
          checkedOut: prev.checkedOut + (newStatus === '0' ? 1 : -1),
          total: prev.total,
        }));
      } else {
        alert(data.message || 'Failed to update status');
      }
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setUpdatingIds(prev => {
        const next = new Set(prev);
        next.delete(kidId);
        return next;
      });
    }
  };

  // Filter kids based on selected filter and search term
  const filteredKids = kids.filter(kid => {
    // Status filter
    if (filter === 'checked-in' && kid.status !== '1') return false;
    if (filter === 'checked-out' && kid.status !== '0') return false;

    // Search filter
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      const matchesName = kid.name.toLowerCase().includes(search);
      const matchesCardId = kid.parent?.fageTag?.toLowerCase().includes(search);
      if (!matchesName && !matchesCardId) return false;
    }

    return true;
  });

  /** Tailwind class string for card border/background styling by check-in status. */
  const getStatusColor = (status: '0' | '1') => {
    return status === '1' ? 'bg-green-100 border-green-300 text-green-800' : 'bg-gray-100 border-gray-300 text-gray-800';
  };

  /** Small pill label showing Checked In vs Checked Out for a kid row. */
  const getStatusBadge = (status: '0' | '1') => {
    return status === '1' ? (
      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-500 text-white">
        Checked In
      </span>
    ) : (
      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-400 text-white">
        Checked Out
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            📊
          </div>
          <h1 className="text-3xl md:text-4xl mb-2 text-[#6B4B4B]">
            Check-In Dashboard
          </h1>
          <p className="text-[#8B6B6B]">Manage kid check-in and check-out status</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg">
            <div className="text-sm text-[#8B6B6B] mb-1">Total Kids</div>
            <div className="text-3xl font-bold text-[#6B4B4B]">{counts.total}</div>
          </div>
          <div className="p-6 bg-white/90 backdrop-blur border border-green-300 shadow-lg rounded-lg">
            <div className="text-sm text-[#8B6B6B] mb-1">Checked In</div>
            <div className="text-3xl font-bold text-green-600">{counts.checkedIn}</div>
          </div>
          <div className="p-6 bg-white/90 backdrop-blur border border-gray-300 shadow-lg rounded-lg">
            <div className="text-sm text-[#8B6B6B] mb-1">Checked Out</div>
            <div className="text-3xl font-bold text-gray-600">{counts.checkedOut}</div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Filter Buttons */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setFilter('all')}
                className={`px-4 py-2 rounded transition-colors ${
                  filter === 'all'
                    ? 'bg-[#D6A9A9] text-white'
                    : 'bg-[#F3E8E6] text-[#6B4B4B] hover:bg-[#E8CFCF]'
                }`}
              >
                All ({counts.total})
              </button>
              <button
                onClick={() => setFilter('checked-in')}
                className={`px-4 py-2 rounded transition-colors ${
                  filter === 'checked-in'
                    ? 'bg-green-500 text-white'
                    : 'bg-green-50 text-green-700 hover:bg-green-100'
                }`}
              >
                Checked In ({counts.checkedIn})
              </button>
              <button
                onClick={() => setFilter('checked-out')}
                className={`px-4 py-2 rounded transition-colors ${
                  filter === 'checked-out'
                    ? 'bg-gray-500 text-white'
                    : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                }`}
              >
                Checked Out ({counts.checkedOut})
              </button>
            </div>

            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by name or card ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-[#E8CFCF] rounded bg-white text-[#6B4B4B] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20"
              />
            </div>

            {/* Refresh Button */}
            <button
              onClick={fetchKids}
              disabled={loading}
              className="px-4 py-2 bg-[#D6A9A9] text-white rounded hover:bg-[#C99999] transition-colors disabled:opacity-50"
            >
              {loading ? 'Loading...' : '🔄 Refresh'}
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Kids List */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#D6A9A9]"></div>
            <p className="mt-4 text-[#6B4B4B]">Loading kids data...</p>
          </div>
        ) : filteredKids.length === 0 ? (
          <div className="p-12 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg text-center">
            <p className="text-[#8B6B6B] text-lg">
              {searchTerm || filter !== 'all' 
                ? 'No kids found matching your filters.' 
                : 'No kids registered yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredKids.map((kid) => (
              <div
                key={kid.id}
                className={`p-6 bg-white/90 backdrop-blur border-2 rounded-lg shadow-lg transition-all hover:shadow-xl ${
                  kid.status === '1' ? 'border-green-300' : 'border-gray-300'
                }`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold text-[#6B4B4B] mb-1">
                      {kid.name}
                    </h3>
                    {kid.age && (
                      <p className="text-sm text-[#8B6B6B]">Age: {kid.age}</p>
                    )}
                  </div>
                  {getStatusBadge(kid.status)}
                </div>

                {kid.parent && (
                  <div className="mb-4 space-y-1">
                    <div className="text-sm">
                      <span className="text-[#8B6B6B]">Card ID:</span>{' '}
                      <span className="font-mono text-[#6B4B4B] font-semibold">
                        {kid.parent.fageTag}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-[#8B6B6B]">Location:</span>{' '}
                      <span className="text-[#6B4B4B]">{kid.parent.location}</span>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => handleStatusToggle(kid.id, kid.status)}
                  disabled={updatingIds.has(kid.id)}
                  className={`w-full px-4 py-2 rounded font-semibold transition-colors ${
                    kid.status === '1'
                      ? 'bg-gray-500 hover:bg-gray-600 text-white'
                      : 'bg-green-500 hover:bg-green-600 text-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {updatingIds.has(kid.id) ? (
                    'Updating...'
                  ) : kid.status === '1' ? (
                    'Check Out'
                  ) : (
                    'Check In'
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
