import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { clearSession } from './authSlice';

// A row of GetMyMachines. It has no machine code: owners and operators
// never see it, so the machine ID is used everywhere instead.
export interface Machine {
  machineID: number;
  machineName: string;
  mappingType?: 'P' | 'S'; // P = owner, S = operator
  // A = in service; I = taken out of service by an admin
  machineStatus?: string;
  franchiseeName?: string | null;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
}

interface MachineState {
  selectedMachine: Machine | null;
}

const initialState: MachineState = {
  selectedMachine: null,
};

const machineSlice = createSlice({
  name: 'machine',
  initialState,
  reducers: {
    setSelectedMachine: (state, action: PayloadAction<Machine>) => {
      state.selectedMachine = action.payload;
    },
    clearSelectedMachine: (state) => {
      state.selectedMachine = null;
    },
  },
  extraReducers: builder => {
    // The next user may not have access to this machine.
    builder.addCase(clearSession, () => initialState);
  },
});

export const { setSelectedMachine, clearSelectedMachine } = machineSlice.actions;
export default machineSlice.reducer;
