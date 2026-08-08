import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Machine {
  machineID: number;
  machineName: string;
  machineCode: string;
}

interface Franchisedetail {
  franchiseeId: number;
}

interface MachineState {
  selectedMachine: Machine | null;
  Franchisedetails:Franchisedetail[]
}

const initialState: MachineState = {
  selectedMachine: null,
  Franchisedetails: []
};

const machineSlice = createSlice({
  name: 'machine',
  initialState,
  reducers: {
    setSelectedMachine: (state, action: PayloadAction<Machine>) => {
      state.selectedMachine = action.payload;
    },
    setFranchisedetails: (state,action: PayloadAction<Franchisedetail[]>) => {
      state.Franchisedetails = action.payload;
    },
    clearSelectedMachine: (state) => {
      state.selectedMachine = null;
    },
  },
});

export const { setSelectedMachine, clearSelectedMachine, setFranchisedetails } = machineSlice.actions;
export default machineSlice.reducer;