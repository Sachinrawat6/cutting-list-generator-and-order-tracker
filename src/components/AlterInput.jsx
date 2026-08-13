import React from 'react';

const AlterInput = ({ setManualStyle, alterInputRef, manualStyle, handleAlterManualSubmit, setAlterSelectedSize, setSelectedSize, selectedSize, alterSelectedSize, alterManualStyle, setAlterManualStyle }) => {
    return (
        <div className="bg-gray-100 p-6 rounded-lg shadow-sm max-w-md mx-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Alter Scanner</h2>
            <div className="flex flex-col gap-4">
                {/* Number Input */}
                <div>
                    <input
                        type="number"
                        className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-3  "
                        placeholder="Enter style number...."
                        value={alterManualStyle}
                        ref={alterInputRef}
                        onChange={(e) => setAlterManualStyle(e.target.value)}
                    />
                </div>

                {/* Actual Size Select */}
                <div>
                    <label htmlFor="actual-size" className="block mb-2 text-sm font-medium text-gray-900 ">
                        Actual Size
                    </label>
                    <select
                        onChange={(e) => setSelectedSize(e.target.value)}
                        id="actual-size"
                        value={selectedSize}
                        className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5  "
                    >
                        <option value="">Select Actual Size</option>
                        <option value="XXS">XXS</option>
                        <option value="XS">XS</option>
                        <option value="S">S</option>
                        <option value="M">M</option>
                        <option value="L">L</option>
                        <option value="XL">XL</option>
                        <option value="2XL">2XL</option>
                        <option value="3XL">3XL</option>
                        <option value="4XL">4XL</option>
                        <option value="5XL">5XL</option>
                    </select>
                </div>

                {/* Alter Size Select */}
                <div>
                    <label htmlFor="alter-size" className="block mb-2 text-sm font-medium text-gray-900 ">
                        Alter Size
                    </label>
                    <select
                        onChange={(e) => setAlterSelectedSize(e.target.value)}
                        value={alterSelectedSize}
                        id="alter-size"
                        className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5 "
                    >
                        <option value="">Select Alter Size</option>
                        <option value="XXS">XXS</option>
                        <option value="XS">XS</option>
                        <option value="S">S</option>
                        <option value="M">M</option>
                        <option value="L">L</option>
                        <option value="XL">XL</option>
                        <option value="2XL">2XL</option>
                        <option value="3XL">3XL</option>
                        <option value="4XL">4XL</option>
                        <option value="5XL">5XL</option>
                    </select>
                </div>

                {/* Add Button */}
                <button
                    onClick={handleAlterManualSubmit}
                    className="text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5 dark:bg-blue-600 dark:hover:bg-blue-700 focus:outline-none dark:focus:ring-blue-800 transition-colors duration-200">
                    Add
                </button>
            </div>
        </div>
    );
};

export default AlterInput;