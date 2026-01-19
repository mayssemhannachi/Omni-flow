import { TaskDefinition } from './types';

export const SAMPLE_TASKS: TaskDefinition[] = [
  {
    id: 'cpu-assembly',
    name: 'CPU Installation Procedure',
    description: 'Standard procedure for installing a CPU into a motherboard socket.',
    steps: [
      { id: '1', title: 'Open Socket Latch', description: 'Unclip and lift the retention arm.', status: 'pending' },
      { id: '2', title: 'Remove Protective Cover', description: 'Remove the black plastic cover from the socket.', status: 'pending' },
      { id: '3', title: 'Align CPU', description: 'Match the golden triangle on the CPU with the socket corner.', status: 'pending' },
      { id: '4', title: 'Insert CPU', description: 'Gently place the CPU into the socket without force.', status: 'pending' },
      { id: '5', title: 'Close Retention Arm', description: 'Lower the arm and lock it under the tab.', status: 'pending' },
    ]
  },
  {
    id: 'origami-crane',
    name: 'Origami Crane (Full)',
    description: 'Complete procedure to fold a traditional paper crane.',
    steps: [
      { id: '1', title: 'Square Base', description: 'Fold diagonals and medians to collapse into a square base.', status: 'pending' },
      { id: '2', title: 'Kite Folds', description: 'Fold the top layer side corners to the center line.', status: 'pending' },
      { id: '3', title: 'Petal Fold (Front)', description: 'Lift the flap and flatten into a long diamond (Bird Base).', status: 'pending' },
      { id: '4', title: 'Petal Fold (Back)', description: 'Flip over and repeat the petal fold on the other side.', status: 'pending' },
      { id: '5', title: 'Slim Legs', description: 'Fold the side edges of the split bottom parts to the center.', status: 'pending' },
      { id: '6', title: 'Form Tail', description: 'Inside-reverse fold one bottom point up for the tail.', status: 'pending' },
      { id: '7', title: 'Form Neck', description: 'Inside-reverse fold the other bottom point up for the neck.', status: 'pending' },
      { id: '8', title: 'Make Head', description: 'Inside-reverse fold the tip of the neck to make the beak.', status: 'pending' },
      { id: '9', title: 'Finish Wings', description: 'Fold the wings down and gently inflate the body.', status: 'pending' },
    ]
  }
];

export const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-12-2025';